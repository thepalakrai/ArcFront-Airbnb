"""Booking endpoints: create (with overlap + host-rule validation), list my trips, cancel."""
import threading
from collections import defaultdict
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from .. import models, schemas, services
from ..database import get_db

router = APIRouter(prefix="/api/bookings", tags=["bookings"])

# Fast path: serialises "check availability -> insert" per listing inside this process so concurrent
# requests get a clean 409 without touching the database. It is NOT the safety net - the real guarantee
# is the (listing_id, night) primary key of `booking_nights`, which holds across any number of workers.
_listing_locks: dict[int, threading.Lock] = defaultdict(threading.Lock)


@router.post("", response_model=schemas.BookingOut, status_code=201)
def create_booking(
    body: schemas.BookingIn,
    db: Session = Depends(get_db),
    user: models.User = Depends(services.current_user),
):
    listing = db.get(models.Listing, body.listing_id)
    if not listing:
        raise HTTPException(404, "Listing not found")
    if listing.status != "published":
        raise HTTPException(409, "This listing isn't accepting bookings right now")
    if listing.host_id == user.id:
        raise HTTPException(400, "You can't book your own listing")
    services.validate_stay(listing, body.check_in, body.check_out, body.guests, body.pets)

    with _listing_locks[listing.id]:
        if services.has_overlap(db, listing.id, body.check_in, body.check_out):
            raise HTTPException(409, "Those dates are no longer available")
        q = services.quote(listing, body.check_in, body.check_out, body.guests, body.pets,
                           services.calendar_overrides(db, listing.id, body.check_in, body.check_out),
                           welcome=services.welcome_pct(db, user))
        booking = models.Booking(
            listing_id=listing.id, guest_id=user.id,
            check_in=body.check_in, check_out=body.check_out, guests=body.guests,
            infants=body.infants, pets=body.pets,
            nights=q.nights, subtotal=q.subtotal, discount=q.discount, cleaning_fee=q.cleaning_fee,
            extra_fees=q.extra_guest_fee + q.pet_fee, service_fee=q.service_fee, total=q.total,
            status="confirmed", confirmation_code=services.confirmation_code(),
        )
        db.add(booking)
        try:
            db.flush()
            services.reserve_nights(db, booking)
            db.flush()   # a night already taken by another worker/process raises IntegrityError here
        except IntegrityError:
            db.rollback()
            raise HTTPException(409, "Those dates are no longer available")
        services.notify(
            db, listing.host_id, "booking", f"New booking: {listing.title}",
            f"{user.name} booked {body.check_in:%d %b} – {body.check_out:%d %b %Y} for {body.guests} guest(s).",
            link="/host", email=True)
        db.commit()
    db.refresh(booking)
    return services.booking_out(booking)


@router.get("/mine", response_model=list[schemas.BookingOut])
def my_trips(
    limit: int = Query(200, ge=1, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    user: models.User = Depends(services.current_user),
):
    B = models.Booking
    rows = db.scalars(
        select(B).where(B.guest_id == user.id).order_by(B.check_in.desc(), B.id.desc())
        .offset(offset).limit(limit)
        .options(selectinload(B.listing).selectinload(models.Listing.images),
                 selectinload(B.guest), selectinload(B.reviews))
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
    if b.status == "cancelled":
        raise HTTPException(400, "This reservation is already cancelled")
    if b.check_in <= date.today():
        raise HTTPException(400, "Only upcoming trips can be cancelled")
    b.status = "cancelled"  # cancelled bookings no longer block dates
    services.release_nights(db, b.id)
    services.notify(db, b.listing.host_id, "booking", f"Booking cancelled: {b.listing.title}",
                    f"{user.name} cancelled {b.check_in:%d %b} – {b.check_out:%d %b %Y}.", link="/host", email=True)
    db.commit()
    return services.booking_out(b)
