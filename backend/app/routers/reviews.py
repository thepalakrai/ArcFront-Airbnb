"""Leave a review after a completed stay (bonus feature)."""
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas, services
from ..database import get_db

router = APIRouter(prefix="/api/reviews", tags=["reviews"])


@router.post("", response_model=schemas.ReviewOut, status_code=201)
def create_review(body: schemas.ReviewIn, db: Session = Depends(get_db),
                  user: models.User = Depends(services.current_user)):
    b = db.get(models.Booking, body.booking_id)
    if not b or b.guest_id != user.id:
        raise HTTPException(404, "Booking not found")
    if b.status != "confirmed" or b.check_out > date.today():
        raise HTTPException(400, "You can review a stay after it has ended")
    if b.review:
        raise HTTPException(409, "You've already reviewed this stay")
    r = models.Review(listing_id=b.listing_id, user_id=user.id, booking_id=b.id,
                      rating=body.rating, comment=body.comment)
    db.add(r)
    db.commit()
    db.refresh(r)
    return schemas.ReviewOut.model_validate(r)
