"""Business logic shared by routers: auth dependencies, pricing, availability, notifications, serializers."""
import hmac
import logging
import secrets
import string
from datetime import date, timedelta

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session

from . import config, models, reviewing, schemas
from .database import get_db
from .security import decode_access_token, password_fingerprint

SERVICE_FEE_RATE = config.SERVICE_FEE_RATE
email_log = logging.getLogger("stayly.email")

# ---------------------------------------------------------------- auth dependencies
_bearer = HTTPBearer(auto_error=False)


def _resolve_user(creds: HTTPAuthorizationCredentials | None, db: Session) -> models.User | None:
    if not creds:
        return None
    decoded = decode_access_token(creds.credentials)
    if not decoded:
        return None
    uid, pv = decoded
    user = db.get(models.User, uid)
    # a token minted before the last password change/reset no longer matches -> signed out everywhere
    if not user or not hmac.compare_digest(pv, password_fingerprint(user.password_hash)):
        return None
    return user


def current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> models.User:
    user = _resolve_user(creds, db)
    if not user:
        raise HTTPException(401, "Please log in to continue", headers={"WWW-Authenticate": "Bearer"})
    if user.is_suspended:
        raise HTTPException(403, "This account has been suspended")
    return user


def optional_user(
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> models.User | None:
    user = _resolve_user(creds, db)
    return user if user and not user.is_suspended else None


def require_host(user: models.User = Depends(current_user)) -> models.User:
    if not user.is_host:
        raise HTTPException(403, "Only hosts can do this")
    return user


def require_admin(user: models.User = Depends(current_user)) -> models.User:
    if not user.is_admin:
        raise HTTPException(403, "Admins only")
    return user


# ---------------------------------------------------------------- notifications (in-app + logged "email")
def notify(db: Session, user_id: int, kind: str, title: str, body: str = "", link: str = "",
           email: bool = False) -> None:
    """Queue an in-app notification. With email=True the message is also written to the `stayly.email`
    log - a stand-in for a real mail provider (SES / SendGrid) that keeps the flows demo-able."""
    db.add(models.Notification(user_id=user_id, kind=kind, title=title, body=body, link=link))
    if email:
        email_log.info("EMAIL -> user %s | %s | %s | %s", user_id, title, body, link)


# ---------------------------------------------------------------- pricing
def calendar_overrides(db: Session, listing_id: int, check_in: date, check_out: date) -> dict[date, int]:
    rows = db.execute(
        select(models.CalendarDay.day, models.CalendarDay.price).where(
            models.CalendarDay.listing_id == listing_id,
            models.CalendarDay.price.isnot(None),
            models.CalendarDay.day >= check_in,
            models.CalendarDay.day < check_out,
        )
    ).all()
    return {d: p for d, p in rows}


def nightly_price(listing: models.Listing, day: date, overrides: dict[date, int] | None = None) -> int:
    if overrides and day in overrides:
        return overrides[day]
    if listing.weekend_price and day.weekday() in (4, 5):  # Friday & Saturday nights
        return listing.weekend_price
    return listing.price_per_night


def welcome_pct(db: Session, user: models.User | None) -> int:
    """First-booking welcome offer: only for a signed-in guest with no booking yet (cancelled ones count,
    so cancelling and rebooking can't farm the offer)."""
    if user is None:
        return 0
    has_any = db.scalar(select(func.count()).select_from(models.Booking).where(models.Booking.guest_id == user.id))
    return 0 if has_any else config.WELCOME_OFFER_PCT


def quote(listing: models.Listing, check_in: date, check_out: date, guests: int = 1, pets: int = 0,
          overrides: dict[date, int] | None = None, welcome: int = 0) -> schemas.QuoteOut:
    nights = (check_out - check_in).days
    subtotal = sum(nightly_price(listing, check_in + timedelta(days=i), overrides) for i in range(nights))

    pct, label = 0, ""
    if nights >= 28 and listing.monthly_discount_pct:
        pct, label = listing.monthly_discount_pct, f"Monthly stay discount ({listing.monthly_discount_pct}%)"
    elif nights >= 7 and listing.weekly_discount_pct:
        pct, label = listing.weekly_discount_pct, f"Weekly stay discount ({listing.weekly_discount_pct}%)"
    if welcome:
        pct += welcome
        label = f"{label} + Welcome offer ({welcome}%)" if label else f"Welcome offer ({welcome}%)"
    discount = round(subtotal * pct / 100)

    extra_guest = 0
    if listing.extra_guest_after and guests > listing.extra_guest_after:
        extra_guest = (guests - listing.extra_guest_after) * listing.extra_guest_fee * nights
    pet = listing.pet_fee if pets > 0 else 0

    service_fee = round((subtotal - discount) * SERVICE_FEE_RATE)
    total = subtotal - discount + listing.cleaning_fee + extra_guest + pet + service_fee
    return schemas.QuoteOut(
        nights=nights, price_per_night=listing.price_per_night, subtotal=subtotal,
        discount=discount, discount_label=label, cleaning_fee=listing.cleaning_fee,
        extra_guest_fee=extra_guest, pet_fee=pet, service_fee=service_fee, total=total,
    )


def validate_stay(listing: models.Listing, check_in: date, check_out: date, guests: int = 1,
                  pets: int = 0) -> None:
    """Host rules a stay must satisfy (raises 422)."""
    today = date.today()
    nights = (check_out - check_in).days
    if check_out <= check_in:
        raise HTTPException(422, "Check-out must be after check-in")
    if check_in < today:
        raise HTTPException(422, "Check-in can't be in the past")
    if (check_in - today).days < listing.advance_notice_days:
        raise HTTPException(422, f"This host needs at least {listing.advance_notice_days} day(s) notice")
    if nights < listing.min_nights:
        raise HTTPException(422, f"The minimum stay is {listing.min_nights} night{'s' if listing.min_nights > 1 else ''}")
    if nights > listing.max_nights:
        raise HTTPException(422, f"The maximum stay is {listing.max_nights} nights")
    if guests > listing.max_guests:
        raise HTTPException(422, f"This place allows at most {listing.max_guests} guests")
    if pets > 0 and not listing.pets_allowed:
        raise HTTPException(422, "This host doesn't allow pets")


# ---------------------------------------------------------------- availability
def has_overlap(db: Session, listing_id: int, check_in: date, check_out: date) -> bool:
    """Half-open interval overlap: [check_in, check_out). A same-day turnover (new check-in ==
    existing check-out) is allowed. Nights the host blocked on the calendar also count."""
    booked = db.scalar(
        select(func.count()).select_from(models.Booking).where(
            models.Booking.listing_id == listing_id,
            models.Booking.status == "confirmed",
            models.Booking.check_in < check_out,
            models.Booking.check_out > check_in,
        )
    )
    if booked:
        return True
    blocked = db.scalar(
        select(func.count()).select_from(models.CalendarDay).where(
            models.CalendarDay.listing_id == listing_id,
            models.CalendarDay.blocked.is_(True),
            models.CalendarDay.day >= check_in,
            models.CalendarDay.day < check_out,
        )
    )
    return bool(blocked)


def reserve_nights(db: Session, booking: models.Booking) -> None:
    """Claim every night of a confirmed booking. The (listing_id, night) primary key makes the database
    reject an overlapping booking even across several worker processes (raises IntegrityError on flush)."""
    for i in range(booking.nights):
        db.add(models.BookingNight(
            listing_id=booking.listing_id,
            booking_id=booking.id,
            night=booking.check_in + timedelta(days=i),
        ))


def release_nights(db: Session, booking_id: int) -> None:
    db.execute(delete(models.BookingNight).where(models.BookingNight.booking_id == booking_id))


def backfill_booking_nights(db: Session) -> int:
    """Create night rows for confirmed bookings that have none.
    Supports both SQLite and PostgreSQL; legacy overlaps are skipped.
    """
    dialect = db.get_bind().dialect.name

    if dialect == "postgresql":
        dialect_insert = pg_insert
    elif dialect == "sqlite":
        dialect_insert = sqlite_insert
    else:
        raise RuntimeError(f"Unsupported database dialect: {dialect}")

    have = select(models.BookingNight.booking_id).distinct()

    rows = db.scalars(
        select(models.Booking).where(
            models.Booking.status == "confirmed",
            models.Booking.id.not_in(have),
        )
    ).all()

    added = 0

    try:
        for b in rows:
            for i in range(b.nights):
                stmt = dialect_insert(models.BookingNight).values(
                    listing_id=b.listing_id,
                    booking_id=b.id,
                    night=b.check_in + timedelta(days=i),
                ).on_conflict_do_nothing(
                    index_elements=["listing_id", "night"]
                )

                result = db.execute(stmt)
                added += result.rowcount or 0

        db.commit()
        return added

    except Exception:
        db.rollback()
        raise


def merge_days(days: list[date]) -> list[tuple[date, date]]:
    """Collapse consecutive nights into [start, end) ranges."""
    out: list[tuple[date, date]] = []
    for d in sorted(set(days)):
        if out and out[-1][1] == d:
            out[-1] = (out[-1][0], d + timedelta(days=1))
        else:
            out.append((d, d + timedelta(days=1)))
    return out


def confirmation_code() -> str:
    alphabet = string.ascii_uppercase + string.digits
    return "HM" + "".join(secrets.choice(alphabet) for _ in range(8))


# ---------------------------------------------------------------- ratings (see reviewing.py)
rating_stats = reviewing.rating_stats


# ---------------------------------------------------------------- serialization
def to_card(
    l: models.Listing,
    stats: dict[int, tuple[float | None, int]],
    wished: set[int],
    totals: dict[int, tuple[int, int]] | None = None,
) -> schemas.ListingCard:
    rating, count = stats.get(l.id, (None, 0))
    nights, total = (totals or {}).get(l.id, (None, None))
    return schemas.ListingCard(
        id=l.id, title=l.title, city=l.city, neighbourhood=l.neighbourhood, state=l.state,
        country=l.country, property_type=l.property_type, room_type=l.room_type, category=l.category,
        status=l.status, price_per_night=l.price_per_night, max_guests=l.max_guests, bedrooms=l.bedrooms,
        image_urls=[i.url for i in l.images][:5],
        rating=rating, review_count=count, is_superhost=l.host.is_superhost,
        is_guest_favourite=reviewing.is_guest_favourite(rating, count),
        self_check_in=l.self_check_in, cancellation_policy=l.cancellation_policy,
        host_name=l.host.name, is_wishlisted=l.id in wished,
        latitude=l.latitude, longitude=l.longitude, nights=nights, total_price=total,
    )


def wished_ids(db: Session, user: models.User | None) -> set[int]:
    if not user:
        return set()
    return set(db.scalars(
        select(models.WishlistItem.listing_id)
        .join(models.Wishlist, models.Wishlist.id == models.WishlistItem.wishlist_id)
        .where(models.Wishlist.user_id == user.id)
    ))


def booking_out(b: models.Booking) -> schemas.BookingOut:
    return schemas.BookingOut(
        id=b.id, listing_id=b.listing_id, guest_id=b.guest_id,
        check_in=b.check_in, check_out=b.check_out, guests=b.guests, infants=b.infants, pets=b.pets,
        nights=b.nights, subtotal=b.subtotal, discount=b.discount, cleaning_fee=b.cleaning_fee,
        extra_fees=b.extra_fees, service_fee=b.service_fee,
        total=b.total, status=b.status, confirmation_code=b.confirmation_code,
        created_at=b.created_at,
        listing=schemas.BookingListingBrief(
            id=b.listing.id, title=b.listing.title, city=b.listing.city,
            country=b.listing.country, image_urls=[i.url for i in b.listing.images][:1],
        ),
        guest_name=b.guest.name,
        has_review=any(r.author_role == "guest" for r in b.reviews),
        has_host_review=any(r.author_role == "host" for r in b.reviews),
        review_deadline=reviewing.window_end(b.check_out),
    )


def host_out(u: models.User) -> schemas.HostOut:
    return schemas.HostOut.model_validate(u)


def review_out(r: models.Review, *, with_private: bool = False, with_listing: bool = False) -> schemas.ReviewOut:
    return schemas.ReviewOut(
        id=r.id, author_role=r.author_role, rating=r.rating, comment=r.comment, created_at=r.created_at,
        user=host_out(r.user),
        categories=schemas.ReviewCategories(**{k: getattr(r, k) for k in reviewing.CATEGORY_KEYS}),
        host_reply=r.host_reply, host_reply_at=r.host_reply_at,
        listing_id=r.listing_id if with_listing else None,
        listing_title=r.listing.title if with_listing else None,
        private_feedback=r.private_feedback if with_private else None,
    )


def build_cards(db: Session, listings: list[models.Listing], viewer: models.User | None,
                totals: dict[int, tuple[int, int]] | None = None) -> list[schemas.ListingCard]:
    """Serialise listings to cards with batched rating + wishlist lookups (no N+1)."""
    stats = rating_stats(db, [l.id for l in listings])
    wished = wished_ids(db, viewer)
    return [to_card(l, stats, wished, totals) for l in listings]