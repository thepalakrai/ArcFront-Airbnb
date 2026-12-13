"""Reporting + support requests from users; handled in the admin console."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import models, schemas, services
from ..database import get_db

router = APIRouter(prefix="/api/reports", tags=["reports"])


def report_out(db: Session, r: models.Report) -> schemas.ReportOut:
    label = None
    if r.kind == "listing" and r.target_id:
        l = db.get(models.Listing, r.target_id)
        label = l.title if l else f"Listing #{r.target_id} (deleted)"
    elif r.kind == "user" and r.target_id:
        u = db.get(models.User, r.target_id)
        label = u.name if u else f"User #{r.target_id} (deleted)"
    out = schemas.ReportOut.model_validate(r)
    out.reporter_name = r.reporter.name if r.reporter else None
    out.target_label = label
    return out


@router.post("", response_model=schemas.ReportOut, status_code=201)
def create_report(body: schemas.ReportIn, db: Session = Depends(get_db),
                  user: models.User = Depends(services.current_user)):
    if body.kind == "listing":
        if not db.get(models.Listing, body.target_id):
            raise HTTPException(404, "Listing not found")
    elif body.kind == "user":
        if not db.get(models.User, body.target_id):
            raise HTTPException(404, "User not found")
        if body.target_id == user.id:
            raise HTTPException(400, "You can't report yourself")
    r = models.Report(reporter_id=user.id, kind=body.kind, target_id=body.target_id,
                      reason=body.reason.strip(), details=body.details.strip())
    db.add(r)
    db.commit()
    db.refresh(r)
    return report_out(db, r)


@router.get("/mine", response_model=list[schemas.ReportOut])
def my_reports(db: Session = Depends(get_db), user: models.User = Depends(services.current_user)):
    rows = db.scalars(select(models.Report).where(models.Report.reporter_id == user.id)
                      .order_by(models.Report.created_at.desc())).all()
    return [report_out(db, r) for r in rows]
