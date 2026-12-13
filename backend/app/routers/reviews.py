"""Double-blind reviews: guests review the stay, hosts review the guest; replies; pending list."""
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from .. import models, reviewing, schemas, services
from ..database import get_db
from ..models import utcnow

router = APIRouter(prefix="/api/reviews", tags=["reviews"])


@router.post("", response_model=schemas.ReviewOut, status_code=201)
def create_review(body: schemas.ReviewIn, db: Session = Depends(get_db),
                  user: models.User = Depends(services.current_user)):
    b = db.get(models.Booking, body.booking_id)
    if not b:
        raise HTTPException(404, "Booking not found")
    if b.guest_id == user.id:
        role = "guest"
    elif b.listing.host_id == user.id:
        role = "host"
    else:
        raise HTTPException(404, "Booking not found")

    today = date.today()
    if b.status != "confirmed" or b.check_out > today:
        raise HTTPException(400, "You can review a stay after it has ended")
    if today > reviewing.window_end(b.check_out):
        raise HTTPException(400, "The review window for this stay has closed")
    if any(r.author_role == role for r in b.reviews):
        raise HTTPException(409, "You've already reviewed this stay")

    cats = body.categories.model_dump() if role == "guest" else {}
    r = models.Review(
        listing_id=b.listing_id, user_id=user.id, booking_id=b.id, author_role=role,
        rating=body.rating, comment=body.comment.strip(),
        private_feedback=body.private_feedback.strip() if role == "guest" else "", **cats,
    )
    other = next((x for x in b.reviews if x.author_role != role), None)
    if other:   # both sides are in -> reveal both at once
        now = utcnow()
        r.published_at = now
        other.published_at = other.published_at or now
    db.add(r)

    target = b.listing.host_id if role == "guest" else b.guest_id
    services.notify(
        db, target, "review",
        f"{user.name} reviewed your {'listing' if role == 'guest' else 'stay'}"
        if other else f"{user.name} has reviewed their stay",
        "Both reviews are now public." if other else
        f"Submit your review before {reviewing.window_end(b.check_out):%d %b %Y} to see theirs. "
        "Reviews are revealed together.",
        link="/host" if role == "guest" else "/trips")
    try:
        db.commit()
    except IntegrityError:   # double-submit race on the unique (booking, role) constraint
        db.rollback()
        raise HTTPException(409, "You've already reviewed this stay")
    db.refresh(r)
    return services.review_out(r, with_private=True)


@router.get("/pending", response_model=list[schemas.PendingReview])
def pending_reviews(db: Session = Depends(get_db), user: models.User = Depends(services.current_user)):
    """Completed stays (still inside the 14-day window) that I haven't reviewed yet - as guest or host."""
    today = date.today()
    B = models.Booking
    rows = db.scalars(
        select(B).join(models.Listing).where(
            B.status == "confirmed", B.check_out <= today,
            (B.guest_id == user.id) | (models.Listing.host_id == user.id))
        .options(selectinload(B.listing), selectinload(B.guest), selectinload(B.reviews))
    ).all()
    out = []
    for b in rows:
        deadline = reviewing.window_end(b.check_out)
        if today > deadline:
            continue
        for role, uid, other in (("guest", b.guest_id, b.listing.host.name), ("host", b.listing.host_id, b.guest.name)):
            if uid == user.id and not any(r.author_role == role for r in b.reviews):
                out.append(schemas.PendingReview(
                    booking_id=b.id, role=role, listing_id=b.listing_id, listing_title=b.listing.title,
                    other_party_name=other, check_out=b.check_out, deadline=deadline))
    return sorted(out, key=lambda p: p.deadline)


@router.post("/{review_id}/reply", response_model=schemas.ReviewOut)
def reply_to_review(review_id: int, body: schemas.ReplyIn, db: Session = Depends(get_db),
                    host: models.User = Depends(services.require_host)):
    r = db.get(models.Review, review_id)
    if not r or r.author_role != "guest" or r.listing.host_id != host.id:
        raise HTTPException(404, "Review not found")
    if not reviewing.is_public(r):
        raise HTTPException(400, "You can reply once the review is public")
    if r.host_reply:
        raise HTTPException(409, "You've already replied to this review")
    r.host_reply = body.text.strip()
    r.host_reply_at = utcnow()
    services.notify(db, r.user_id, "review", f"{host.name} replied to your review", r.host_reply[:140],
                    link=f"/listings/{r.listing_id}#reviews")
    db.commit()
    db.refresh(r)
    return services.review_out(r, with_private=True)
