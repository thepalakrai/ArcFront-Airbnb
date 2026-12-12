"""Business logic shared by routers: pricing, availability, serialization."""
import secrets
import string
from datetime import date

from fastapi import Depends, Header, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from . import models, schemas
from .database import get_db

SERVICE_FEE_RATE = 0.14  # guest service fee, % of subtotal


# ---------- mocked auth: the "current user" is chosen via X-User-Id ----------
def current_user(
    x_user_id: int | None = Header(default=None),
    db: Session = Depends(get_db),
) -> models.User:
    user = db.get(models.User, x_user_id) if x_user_id else None
    if not user:
        raise HTTPException(401, "Select a user (X-User-Id header) to continue")
    return user


def optional_user(
    x_user_id: int | None = Header(default=None),
    db: Session = Depends(get_db),
) -> models.User | None:
    return db.get(models.User, x_user_id) if x_user_id else None


def require_host(user: models.User = Depends(current_user)) -> models.User:
    if not user.is_host:
        raise HTTPException(403, "Only hosts can do this")
    return user


# ---------- pricing ----------
def quote(listing: models.Listing, check_in: date, check_out: date) -> schemas.QuoteOut:
    nights = (check_out - check_in).days
    subtotal = nights * listing.price_per_night
    service_fee = round(subtotal * SERVICE_FEE_RATE)
    total = subtotal + listing.cleaning_fee + service_fee
    return schemas.QuoteOut(
        nights=nights,
        price_per_night=listing.price_per_night,
        subtotal=subtotal,
        cleaning_fee=listing.cleaning_fee,
        service_fee=service_fee,
        total=total,
    )


# ---------- availability ----------
def has_overlap(db: Session, listing_id: int, check_in: date, check_out: date) -> bool:
    """Half-open interval overlap: [check_in, check_out). A same-day
    turnover (new check-in == existing check-out) is allowed."""
    stmt = select(func.count()).select_from(models.Booking).where(
        models.Booking.listing_id == listing_id,
        models.Booking.status == "confirmed",
        models.Booking.check_in < check_out,
        models.Booking.check_out > check_in,
    )
    return db.scalar(stmt) > 0


def confirmation_code() -> str:
    alphabet = string.ascii_uppercase + string.digits
    return "HM" + "".join(secrets.choice(alphabet) for _ in range(8))


# ---------- ratings ----------
def rating_stats(db: Session, listing_ids: list[int]) -> dict[int, tuple[float | None, int]]:
    if not listing_ids:
        return {}
    rows = db.execute(
        select(models.Review.listing_id, func.avg(models.Review.rating), func.count())
        .where(models.Review.listing_id.in_(listing_ids))
        .group_by(models.Review.listing_id)
    ).all()
    return {lid: (round(float(avg), 2), cnt) for lid, avg, cnt in rows}


# ---------- serialization ----------
def to_card(
    l: models.Listing,
    stats: dict[int, tuple[float | None, int]],
    wished: set[int],
) -> schemas.ListingCard:
    rating, count = stats.get(l.id, (None, 0))
    return schemas.ListingCard(
        id=l.id, title=l.title, city=l.city, state=l.state, country=l.country,
        property_type=l.property_type, category=l.category,
        price_per_night=l.price_per_night, max_guests=l.max_guests, bedrooms=l.bedrooms,
        image_urls=[i.url for i in l.images][:5],
        rating=rating, review_count=count, is_superhost=l.host.is_superhost,
        host_name=l.host.name, is_wishlisted=l.id in wished,
        latitude=l.latitude, longitude=l.longitude,
    )


def wished_ids(db: Session, user: models.User | None) -> set[int]:
    if not user:
        return set()
    return set(db.scalars(
        select(models.WishlistItem.listing_id).where(models.WishlistItem.user_id == user.id)
    ))


def booking_out(b: models.Booking) -> schemas.BookingOut:
    return schemas.BookingOut(
        id=b.id, listing_id=b.listing_id, guest_id=b.guest_id,
        check_in=b.check_in, check_out=b.check_out, guests=b.guests, nights=b.nights,
        subtotal=b.subtotal, cleaning_fee=b.cleaning_fee, service_fee=b.service_fee,
        total=b.total, status=b.status, confirmation_code=b.confirmation_code,
        created_at=b.created_at,
        listing=schemas.BookingListingBrief(
            id=b.listing.id, title=b.listing.title, city=b.listing.city,
            country=b.listing.country, image_urls=[i.url for i in b.listing.images][:1],
        ),
        guest_name=b.guest.name,
        has_review=b.review is not None,
    )
