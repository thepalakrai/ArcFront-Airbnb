"""Review visibility (double-blind), rating aggregates, guest-favourite and Superhost rules."""
from datetime import date, timedelta

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from . import config, models
from .models import utcnow

CATEGORY_KEYS = ["cleanliness", "accuracy", "checkin", "communication", "location", "value"]


def window_end(check_out: date) -> date:
    """Last day on which either side may still review a stay."""
    return check_out + timedelta(days=config.REVIEW_WINDOW_DAYS)


def public_clause(today: date | None = None):
    """SQL predicate: a review is public once both sides reviewed, or the review window has closed.

    Needs `models.Booking` joined (outer) on `Review.booking_id`.
    """
    today = today or date.today()
    cutoff = today - timedelta(days=config.REVIEW_WINDOW_DAYS)
    return or_(models.Review.published_at.isnot(None), models.Booking.check_out < cutoff)


def is_public(r: models.Review, today: date | None = None) -> bool:
    """Python twin of public_clause() for a single review."""
    today = today or date.today()
    if r.published_at is not None or r.booking is None:
        return True
    return r.booking.check_out < today - timedelta(days=config.REVIEW_WINDOW_DAYS)


def public_guest_reviews(stmt, today: date | None = None):
    """Restrict a `select(Review...)` to public, guest-authored reviews."""
    return (
        stmt.join(models.Booking, models.Booking.id == models.Review.booking_id, isouter=True)
        .where(models.Review.author_role == "guest", public_clause(today))
    )


def rating_subquery(today: date | None = None):
    """(listing_id, avg_rating, review_count) over public guest reviews - used by search & sort."""
    q = select(
        models.Review.listing_id.label("listing_id"),
        func.avg(models.Review.rating).label("avg_rating"),
        func.count().label("review_count"),
    )
    return public_guest_reviews(q, today).group_by(models.Review.listing_id).subquery()


def is_guest_favourite(rating: float | None, count: int) -> bool:
    return bool(rating is not None and rating >= config.GUEST_FAV_MIN_RATING and count >= config.GUEST_FAV_MIN_REVIEWS)


def rating_stats(db: Session, listing_ids: list[int]) -> dict[int, tuple[float | None, int]]:
    if not listing_ids:
        return {}
    q = select(models.Review.listing_id, func.avg(models.Review.rating), func.count()).where(
        models.Review.listing_id.in_(listing_ids)
    )
    rows = db.execute(public_guest_reviews(q).group_by(models.Review.listing_id)).all()
    return {lid: (round(float(avg), 2), cnt) for lid, avg, cnt in rows}


def category_ratings(db: Session, listing_id: int) -> dict[str, float | None]:
    cols = [func.avg(getattr(models.Review, k)) for k in CATEGORY_KEYS]
    row = db.execute(public_guest_reviews(select(*cols).where(models.Review.listing_id == listing_id))).one()
    return {k: (round(float(v), 2) if v is not None else None) for k, v in zip(CATEGORY_KEYS, row)}


def rating_breakdown(db: Session, listing_id: int) -> dict[int, int]:
    q = select(models.Review.rating, func.count()).where(models.Review.listing_id == listing_id)
    rows = db.execute(public_guest_reviews(q).group_by(models.Review.rating)).all()
    out = {s: 0 for s in range(1, 6)}
    out.update({int(r): int(c) for r, c in rows})
    return out


# ----------------------------------------------------------------- Superhost
def response_rate(db: Session, host_id: int) -> float | None:
    """Share of guest-started conversations where the host has replied (None if there are none)."""
    convs = db.scalars(select(models.Conversation).where(models.Conversation.host_id == host_id)).all()
    if not convs:
        return None
    answered = 0
    for c in convs:
        if any(m.sender_id == host_id for m in c.messages):
            answered += 1
    return round(answered / len(convs), 3)


def superhost_status(db: Session, host: models.User) -> list[dict]:
    q = select(func.avg(models.Review.rating), func.count()).join(
        models.Listing, models.Listing.id == models.Review.listing_id
    ).where(models.Listing.host_id == host.id)
    avg, _cnt = db.execute(public_guest_reviews(q)).one()
    stays = db.scalar(
        select(func.count()).select_from(models.Booking).join(models.Listing).where(
            models.Listing.host_id == host.id,
            models.Booking.status == "confirmed",
            models.Booking.check_out < date.today(),
        )
    ) or 0
    rr = response_rate(db, host.id)
    avg_v = round(float(avg), 2) if avg is not None else None
    return [
        {"key": "rating", "label": "Overall rating", "value": avg_v,
         "target": config.SUPERHOST_MIN_RATING, "met": avg_v is not None and avg_v >= config.SUPERHOST_MIN_RATING},
        {"key": "stays", "label": "Completed stays", "value": float(stays),
         "target": float(config.SUPERHOST_MIN_STAYS), "met": stays >= config.SUPERHOST_MIN_STAYS},
        {"key": "response_rate", "label": "Response rate", "value": rr if rr is not None else None,
         "target": config.SUPERHOST_MIN_RESPONSE_RATE, "met": rr is None or rr >= config.SUPERHOST_MIN_RESPONSE_RATE},
    ]


def evaluate_superhost(db: Session, host: models.User) -> bool:
    ok = all(c["met"] for c in superhost_status(db, host))
    host.is_superhost = ok
    host.superhost_evaluated_at = utcnow()
    return ok


def quarter_start(d: date) -> date:
    return date(d.year, 3 * ((d.month - 1) // 3) + 1, 1)


def ensure_quarterly_evaluation(db: Session) -> int:
    """Re-evaluate every host whose last evaluation predates the current quarter (Airbnb does this quarterly)."""
    qs = quarter_start(date.today())
    hosts = db.scalars(select(models.User).where(models.User.is_host.is_(True))).all()
    n = 0
    for h in hosts:
        if h.superhost_evaluated_at is None or h.superhost_evaluated_at.date() < qs:
            evaluate_superhost(db, h)
            n += 1
    if n:
        db.commit()
    return n
