"""Booking endpoints: create (with overlap validation), list my trips, cancel."""
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from .. import models, schemas, services
from ..database import get_db

router = APIRouter(prefix="/api/bookings", tags=["bookings"])


@router.post("", response_model=schemas.BookingOut, status_code=201)
def create_booking(
    body: schemas.BookingIn,
    db: Session = Depends(get_db),
    user: models.User = Depends(services.current_user),
):
    listing = db.get(models.Listing, body.listing_id)
    if not listing:
        raise HTTPException(404, "Listing not found")
    if listing.host_id == user.id:
        raise HTTPException(400, "You can't book your own listing")
    if body.check_in < date.today():
        raise HTTPException(422, "Check-in can't be in the past")
    if body.guests > listing.max_guests:
        raise HTTPException(422, f"This place allows at most {listing.max_guests} guests")
    if services.has_overlap(db, listing.id, body.check_in, body.check_out):
        raise HTTPException(409, "Those dates are no longer available")

    q = services.quote(listing, body.check_in, body.check_out)
    booking = models.Booking(
        listing_id=listing.id, guest_id=user.id,
        check_in=body.check_in, check_out=body.check_out, guests=body.guests,
        nights=q.nights, subtotal=q.subtotal, cleaning_fee=q.cleaning_fee,
        service_fee=q.service_fee, total=q.total,
        status="confirmed", confirmation_code=services.confirmation_code(),
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return services.booking_out(booking)


@router.get("/mine", response_model=list[schemas.BookingOut])
def my_trips(db: Session = Depends(get_db), user: models.User = Depends(services.current_user)):
    B = models.Booking
    rows = db.scalars(
        select(B).where(B.guest_id == user.id).order_by(B.check_in.desc())
        .options(selectinload(B.listing).selectinload(models.Listing.images),
                 selectinload(B.guest), selectinload(B.review))
    ).all()
    return [services.booking_out(b) for b in rows]


@router.get("/{booking_id}", response_model=schemas.BookingOut)
def get_booking(booking_id: int, db: Session = Depends(get_db),
                user: models.User = Depends(services.current_user)):
    b = db.get(models.Booking, booking_id)
    if not b or (b.guest_id != user.id and b.listing.host_id != user.id):
        raise HTTPException(404, "Booking not found")
    return services.booking_out(b)


@router.post("/{booking_id}/cancel", response_model=schemas.BookingOut)
def cancel_booking(booking_id: int, db: Session = Depends(get_db),
                   user: models.User = Depends(services.current_user)):
    b = db.get(models.Booking, booking_id)
    if not b or b.guest_id != user.id:
        raise HTTPException(404, "Booking not found")
    if b.check_in <= date.today():
        raise HTTPException(400, "Only upcoming trips can be cancelled")
    b.status = "cancelled"  # cancelled bookings no longer block dates
    db.commit()
    return services.booking_out(b)
