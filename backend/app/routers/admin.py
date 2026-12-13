"""Admin / moderation console API (admins only)."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from .. import models, schemas, services
from ..database import get_db
from ..models import utcnow
from .reports import report_out

router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(services.require_admin)])


@router.get("/overview", response_model=schemas.AdminOverview)
def overview(db: Session = Depends(get_db)):
    count = lambda stmt: db.scalar(stmt) or 0  # noqa: E731
    return schemas.AdminOverview(
        users=count(select(func.count()).select_from(models.User)),
        hosts=count(select(func.count()).select_from(models.User).where(models.User.is_host.is_(True))),
        listings=count(select(func.count()).select_from(models.Listing)),
        bookings=count(select(func.count()).select_from(models.Booking)),
        open_reports=count(select(func.count()).select_from(models.Report).where(models.Report.status == "open")),
    )


@router.get("/reports", response_model=list[schemas.ReportOut])
def reports(status: str | None = Query(None, pattern="^(open|resolved|dismissed)$"), db: Session = Depends(get_db)):
    q = select(models.Report).order_by(models.Report.created_at.desc())
    if status:
        q = q.where(models.Report.status == status)
    return [report_out(db, r) for r in db.scalars(q.limit(200)).all()]


@router.post("/reports/{report_id}/resolve", response_model=schemas.ReportOut)
def resolve_report(report_id: int, body: schemas.ReportResolve, db: Session = Depends(get_db),
                   admin: models.User = Depends(services.require_admin)):
    r = db.get(models.Report, report_id)
    if not r:
        raise HTTPException(404, "Report not found")
    if r.status != "open":
        raise HTTPException(409, "This report has already been handled")

    if body.action == "unlist_listing":
        l = db.get(models.Listing, r.target_id) if r.kind == "listing" else None
        if not l:
            raise HTTPException(400, "This report isn't about a listing")
        l.status = "unlisted"
        services.notify(db, l.host_id, "system", f"Your listing was unlisted: {l.title}",
                        body.note or "It was removed after a report. Contact support if you think this is a mistake.",
                        link="/host", email=True)
    elif body.action == "suspend_user":
        uid = r.target_id if r.kind == "user" else (db.get(models.Listing, r.target_id).host_id
                                                      if r.kind == "listing" and db.get(models.Listing, r.target_id) else None)
        u = db.get(models.User, uid) if uid else None
        if not u or u.is_admin:
            raise HTTPException(400, "No user to suspend for this report")
        u.is_suspended = True

    r.status = "dismissed" if body.action == "dismiss" else "resolved"
    r.resolution_note = body.note.strip()
    r.resolved_at = utcnow()
    if r.reporter_id:
        services.notify(db, r.reporter_id, "system", "Your report was reviewed",
                        body.note or f"Outcome: {r.status}.")
    db.commit()
    return report_out(db, r)


@router.get("/users", response_model=list[schemas.AdminUserOut])
def users(q: str | None = Query(None, max_length=100), db: Session = Depends(get_db)):
    stmt = select(models.User).order_by(models.User.id)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(models.User.name.ilike(like), models.User.email.ilike(like)))
    return db.scalars(stmt.limit(200)).all()


@router.post("/users/{user_id}/suspend", response_model=schemas.AdminUserOut)
def suspend(user_id: int, body: schemas.SuspendIn, db: Session = Depends(get_db),
            admin: models.User = Depends(services.require_admin)):
    u = db.get(models.User, user_id)
    if not u:
        raise HTTPException(404, "User not found")
    if u.is_admin:
        raise HTTPException(400, "Admins can't be suspended")
    u.is_suspended = body.suspended
    db.commit()
    return u


@router.get("/listings", response_model=list[schemas.ListingCard])
def listings(q: str | None = Query(None, max_length=100), db: Session = Depends(get_db),
             admin: models.User = Depends(services.require_admin)):
    from sqlalchemy.orm import selectinload
    L = models.Listing
    stmt = select(L).order_by(L.id.desc()).options(selectinload(L.images), selectinload(L.host))
    if q:
        stmt = stmt.where(L.title.ilike(f"%{q.strip()}%"))
    return services.build_cards(db, list(db.scalars(stmt.limit(100)).all()), admin)


@router.patch("/listings/{listing_id}/status", response_model=schemas.ListingCard)
def listing_status(listing_id: int, body: schemas.ListingStatusIn, db: Session = Depends(get_db),
                   admin: models.User = Depends(services.require_admin)):
    l = db.get(models.Listing, listing_id)
    if not l:
        raise HTTPException(404, "Listing not found")
    l.status = body.status
    db.commit()
    return services.build_cards(db, [l], admin)[0]
