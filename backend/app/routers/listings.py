"""Public listing endpoints: search / filter / map bounds / flexible dates, detail, reviews, availability, quote."""
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy import and_, case, exists, false, func, or_, select
from sqlalchemy.orm import Session, selectinload

from .. import config, ical, models, reviewing, schemas, services
from ..database import get_db

router = APIRouter(prefix="/api/listings", tags=["listings"])


def _like(s: str) -> str:
    """Escape LIKE wildcards in user input so '%' and '_' are matched literally."""
    return "%" + s.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"


def _window_free(check_in: date, check_out: date):
    """SQL: the listing has no booking and no host-blocked night in [check_in, check_out)."""
    L, B, C = models.Listing, models.Booking, models.CalendarDay
    booked = exists().where(B.listing_id == L.id, B.status == "confirmed",
                            B.check_in < check_out, B.check_out > check_in)
    blocked = exists().where(C.listing_id == L.id, C.blocked.is_(True), C.day >= check_in, C.day < check_out)
    return and_(~booked, ~blocked)


@router.get("", response_model=schemas.ListingPage)
def search_listings(
    location: str | None = None,
    neighbourhood: str | None = None,
    category: str | None = None,
    property_types: list[str] = Query(default=[]),
    room_types: list[str] = Query(default=[]),
    amenity_ids: list[int] = Query(default=[]),
    min_price: int | None = Query(None, ge=0),
    max_price: int | None = Query(None, ge=0),
    guests: int | None = Query(None, ge=0, le=32, description="adults + children (infants don't count)"),
    adults: int | None = Query(None, ge=0, le=32),
    children: int | None = Query(None, ge=0, le=32),
    infants: int | None = Query(None, ge=0, le=10),
    pets: int | None = Query(None, ge=0, le=5),
    bedrooms: int | None = Query(None, ge=0),
    beds: int | None = Query(None, ge=0),
    bathrooms: int | None = Query(None, ge=0),
    check_in: date | None = None,
    check_out: date | None = None,
    flex_days: int = Query(0, ge=0, le=14, description="also match stays starting up to N days earlier/later"),
    self_check_in: bool | None = None,
    free_cancellation: bool | None = None,
    accessible: bool | None = None,
    host_language: str | None = None,
    superhost: bool | None = None,
    guest_favourite: bool | None = None,
    min_rating: float | None = Query(None, ge=0, le=5),
    min_lat: float | None = Query(None, ge=-90, le=90),
    max_lat: float | None = Query(None, ge=-90, le=90),
    min_lng: float | None = Query(None, ge=-180, le=180),
    max_lng: float | None = Query(None, ge=-180, le=180),
    sort: str = "recommended",
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=100),
    db: Session = Depends(get_db),
    user: models.User | None = Depends(services.optional_user),
):
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(422, "min_price can't be greater than max_price")
    L, U = models.Listing, models.User
    rs = reviewing.rating_subquery()
    stmt = (
        select(L).join(U, U.id == L.host_id).outerjoin(rs, rs.c.listing_id == L.id)
        .where(L.status == "published")
        .options(selectinload(L.images), selectinload(L.host))
    )

    if location:
        like = _like(location)
        stmt = stmt.where(or_(*(c.ilike(like, escape="\\") for c in
                                (L.city, L.state, L.country, L.title, L.neighbourhood))))
    if neighbourhood:
        stmt = stmt.where(L.neighbourhood.ilike(_like(neighbourhood), escape="\\"))
    if category and category != "all":
        stmt = stmt.where(L.category == category)
    if property_types:
        stmt = stmt.where(L.property_type.in_(property_types))
    if room_types:
        stmt = stmt.where(L.room_type.in_(room_types))
    if min_price is not None:
        stmt = stmt.where(L.price_per_night >= min_price)
    if max_price is not None:
        stmt = stmt.where(L.price_per_night <= max_price)

    # guests: adults + children count towards capacity, infants don't; pets need a pet-friendly host
    headcount = (adults or 0) + (children or 0) if (adults is not None or children is not None) else guests
    if headcount:
        stmt = stmt.where(L.max_guests >= headcount)
    if pets:
        stmt = stmt.where(L.pets_allowed.is_(True))
    if bedrooms:
        stmt = stmt.where(L.bedrooms >= bedrooms)
    if beds:
        stmt = stmt.where(L.beds >= beds)
    if bathrooms:
        stmt = stmt.where(L.bathrooms >= bathrooms)
    for aid in amenity_ids:  # must have ALL selected amenities
        stmt = stmt.where(L.amenities.any(models.Amenity.id == aid))

    if self_check_in:
        stmt = stmt.where(L.self_check_in.is_(True))
    if free_cancellation:
        stmt = stmt.where(L.cancellation_policy == "flexible")
    if accessible:
        stmt = stmt.where(L.amenities.any(models.Amenity.name.in_(config.ACCESSIBILITY_AMENITIES)))
    if host_language:
        stmt = stmt.where(U.languages.ilike(_like(host_language), escape="\\"))
    if superhost:
        stmt = stmt.where(U.is_superhost.is_(True))
    if guest_favourite:
        stmt = stmt.where(rs.c.avg_rating >= config.GUEST_FAV_MIN_RATING,
                          rs.c.review_count >= config.GUEST_FAV_MIN_REVIEWS)
    if min_rating:
        stmt = stmt.where(rs.c.avg_rating >= min_rating)
    if min_lat is not None and max_lat is not None:
        stmt = stmt.where(L.latitude.between(min_lat, max_lat))
    if min_lng is not None and max_lng is not None:
        stmt = stmt.where(L.longitude.between(min_lng, max_lng))

    # availability (+ flexible dates): free for ANY window shifted by up to flex_days
    nights = None
    if check_in and check_out:
        if check_out <= check_in:
            raise HTTPException(422, "Check-out must be after check-in")
        nights = (check_out - check_in).days
        stmt = stmt.where(L.min_nights <= nights, L.max_nights >= nights)
        today = date.today()
        windows = [
            _window_free(check_in + timedelta(days=o), check_out + timedelta(days=o))
            for o in range(-flex_days, flex_days + 1)
            if check_in + timedelta(days=o) >= today
        ]
        stmt = stmt.where(or_(*windows)) if windows else stmt.where(false())
        if flex_days == 0:
            stmt = stmt.where(L.advance_notice_days <= (check_in - today).days)

    total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery()))

    cnt = func.coalesce(rs.c.review_count, 0)
    avg = func.coalesce(rs.c.avg_rating, 0)
    if sort == "price_asc":
        stmt = stmt.order_by(L.price_per_night.asc(), L.id)
    elif sort == "price_desc":
        stmt = stmt.order_by(L.price_per_night.desc(), L.id)
    elif sort == "newest":
        stmt = stmt.order_by(L.created_at.desc(), L.id)
    elif sort == "rating":
        stmt = stmt.order_by(avg.desc(), cnt.desc(), L.id)
    else:
        # recommended: Bayesian-smoothed rating (a 5.0 from one review doesn't beat 4.8 from fifty) + Superhost boost
        score = (5 * 3.5 + avg * cnt) / (5.0 + cnt) + case((U.is_superhost.is_(True), 0.15), else_=0.0)
        stmt = stmt.order_by(score.desc(), L.id)

    rows = db.scalars(stmt.offset((page - 1) * page_size).limit(page_size)).all()

    totals = None
    if nights:
        ids = [r.id for r in rows]
        custom: dict[int, dict[date, int]] = {i: {} for i in ids}
        if ids:
            for lid, day, price in db.execute(
                select(models.CalendarDay.listing_id, models.CalendarDay.day, models.CalendarDay.price).where(
                    models.CalendarDay.listing_id.in_(ids), models.CalendarDay.price.isnot(None),
                    models.CalendarDay.day >= check_in, models.CalendarDay.day < check_out)
            ):
                custom[lid][day] = price
        totals = {
            r.id: (nights, services.quote(r, check_in, check_out, guests=headcount or 1,
                                          pets=pets or 0, overrides=custom[r.id]).total)
            for r in rows
        }

    items = services.build_cards(db, list(rows), user, totals)
    return schemas.ListingPage(items=items, total=total, page=page, page_size=page_size,
                               has_more=page * page_size < total)


# ------------------------------------------------------------------ meta (declared before /{listing_id})
@router.get("/meta/filters")
def filter_meta(db: Session = Depends(get_db)):
    """Data needed to build the filter modal."""
    L = models.Listing
    published = L.status == "published"
    amenities = db.scalars(select(models.Amenity).order_by(models.Amenity.name)).all()
    types = db.scalars(select(L.property_type).where(published).distinct().order_by(L.property_type)).all()
    cats = db.scalars(select(L.category).where(published).distinct().order_by(L.category)).all()
    lo, hi = db.execute(select(func.min(L.price_per_night), func.max(L.price_per_night)).where(published)).one()
    lo, hi = lo or 0, hi or 0

    buckets = 20
    hist = [0] * buckets
    if hi > lo:
        width = (hi - lo) / buckets
        for (p,) in db.execute(select(L.price_per_night).where(published)):
            hist[min(buckets - 1, int((p - lo) / width))] += 1
    elif hi:
        hist[0] = db.scalar(select(func.count()).select_from(L).where(published)) or 0

    langs = sorted({
        s.strip() for (v,) in db.execute(select(models.User.languages).where(models.User.is_host.is_(True)))
        for s in (v or "").split(",") if s.strip()
    })
    return {
        "amenities": [schemas.AmenityOut.model_validate(a) for a in amenities],
        "property_types": list(types),
        "categories": list(cats),
        "room_types": config.ROOM_TYPES,
        "accessibility_amenities": config.ACCESSIBILITY_AMENITIES,
        "host_languages": langs,
        "min_price": lo,
        "max_price": hi,
        "price_histogram": hist,
    }


@router.get("/meta/locations")
def location_suggestions(q: str = "", db: Session = Depends(get_db)):
    """Autocomplete for the search bar: cities and neighbourhoods."""
    L = models.Listing
    out: list[dict] = []
    cities = select(L.city, L.state, L.country).where(L.status == "published").distinct()
    if q:
        cities = cities.where(L.city.ilike(_like(q), escape="\\"))
    for c, s, co in db.execute(cities.order_by(L.city).limit(6)).all():
        out.append({"kind": "city", "city": c, "state": s, "country": co, "neighbourhood": None})
    hoods = select(L.neighbourhood, L.city, L.state, L.country).where(L.status == "published", L.neighbourhood != "").distinct()
    if q:
        hoods = hoods.where(or_(L.neighbourhood.ilike(_like(q), escape="\\"), L.city.ilike(_like(q), escape="\\")))
    for n, c, s, co in db.execute(hoods.order_by(L.neighbourhood).limit(6)).all():
        out.append({"kind": "neighbourhood", "city": c, "state": s, "country": co, "neighbourhood": n})
    return out[:10]


@router.get("/meta/sitemap")
def sitemap_entries(db: Session = Depends(get_db)):
    """Published listing ids for the frontend's sitemap.xml."""
    rows = db.execute(select(models.Listing.id, models.Listing.created_at)
                      .where(models.Listing.status == "published").order_by(models.Listing.id)).all()
    return [{"id": i, "created_at": c} for i, c in rows]


# ------------------------------------------------------------------ detail
def _can_view_unlisted(db: Session, l: models.Listing, user: models.User | None) -> bool:
    if not user:
        return False
    if user.is_admin or l.host_id == user.id:
        return True
    return bool(db.scalar(select(func.count()).select_from(models.Booking).where(
        models.Booking.listing_id == l.id, models.Booking.guest_id == user.id)))


def _visible(db: Session, listing_id: int, user: models.User | None) -> models.Listing:
    """Listing the viewer may see: published ones, or unlisted ones for the host / admin / past guests."""
    l = db.get(models.Listing, listing_id)
    if not l or (l.status != "published" and not _can_view_unlisted(db, l, user)):
        raise HTTPException(404, "Listing not found")
    return l


@router.get("/{listing_id}", response_model=schemas.ListingDetail)
def get_listing(
    listing_id: int,
    db: Session = Depends(get_db),
    user: models.User | None = Depends(services.optional_user),
):
    L = models.Listing
    l = db.scalar(select(L).where(L.id == listing_id).options(selectinload(L.images), selectinload(L.host)))
    if not l or (l.status != "published" and not _can_view_unlisted(db, l, user)):
        raise HTTPException(404, "Listing not found")
    stats = services.rating_stats(db, [l.id])
    rating, count = stats.get(l.id, (None, 0))

    first_page = db.scalars(
        reviewing.public_guest_reviews(select(models.Review).where(models.Review.listing_id == l.id))
        .order_by(models.Review.created_at.desc()).limit(6).options(selectinload(models.Review.user))
    ).all()

    detail = schemas.ListingDetail.model_validate(l)
    detail.rating = rating
    detail.review_count = count
    detail.rating_breakdown = reviewing.rating_breakdown(db, l.id)
    detail.category_ratings = reviewing.category_ratings(db, l.id)
    detail.is_guest_favourite = reviewing.is_guest_favourite(rating, count)
    detail.reviews = [services.review_out(r) for r in first_page]
    detail.is_wishlisted = l.id in services.wished_ids(db, user)
    return detail


@router.get("/{listing_id}/reviews", response_model=schemas.ReviewPage)
def listing_reviews(
    listing_id: int,
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=50),
    sort: str = Query("newest", pattern="^(newest|highest|lowest)$"),
    q: str | None = Query(None, max_length=100),
    db: Session = Depends(get_db),
    user: models.User | None = Depends(services.optional_user),
):
    _visible(db, listing_id, user)
    R = models.Review
    base = reviewing.public_guest_reviews(select(R).where(R.listing_id == listing_id))
    if q:
        base = base.where(R.comment.ilike(_like(q), escape="\\"))
    total = db.scalar(select(func.count()).select_from(base.order_by(None).subquery()))
    order = {"newest": (R.created_at.desc(),), "highest": (R.rating.desc(), R.created_at.desc()),
             "lowest": (R.rating.asc(), R.created_at.desc())}[sort]
    rows = db.scalars(base.order_by(*order, R.id).offset((page - 1) * page_size).limit(page_size)
                      .options(selectinload(R.user))).all()
    return schemas.ReviewPage(items=[services.review_out(r) for r in rows], total=total, page=page,
                              page_size=page_size, has_more=page * page_size < total)


@router.get("/{listing_id}/similar", response_model=list[schemas.ListingCard])
def similar_listings(listing_id: int, db: Session = Depends(get_db),
                     user: models.User | None = Depends(services.optional_user)):
    L = models.Listing
    base = _visible(db, listing_id, user)
    rs = reviewing.rating_subquery()
    rows = db.scalars(
        select(L).outerjoin(rs, rs.c.listing_id == L.id)
        .where(L.id != base.id, L.status == "published", or_(L.city == base.city, L.category == base.category))
        .order_by(case((L.city == base.city, 0), else_=1), func.coalesce(rs.c.avg_rating, 0).desc(), L.id)
        .limit(6).options(selectinload(L.images), selectinload(L.host))
    ).all()
    return services.build_cards(db, list(rows), user)


@router.get("/{listing_id}/availability", response_model=schemas.AvailabilityOut)
def availability(listing_id: int, db: Session = Depends(get_db),
                 user: models.User | None = Depends(services.optional_user)):
    l = _visible(db, listing_id, user)
    today = date.today()
    rows = db.scalars(
        select(models.Booking).where(
            models.Booking.listing_id == listing_id,
            models.Booking.status == "confirmed",
            models.Booking.check_out >= today,
        ).order_by(models.Booking.check_in)
    ).all()
    booked = [(b.check_in, b.check_out) for b in rows]
    blocked_days = db.scalars(
        select(models.CalendarDay.day).where(
            models.CalendarDay.listing_id == listing_id, models.CalendarDay.blocked.is_(True),
            models.CalendarDay.day >= today)
    ).all()
    booked += services.merge_days(list(blocked_days))   # host-blocked nights look the same to guests
    booked.sort()
    return schemas.AvailabilityOut(
        listing_id=listing_id,
        booked=[schemas.BookedRange(check_in=a, check_out=b) for a, b in booked],
        min_nights=l.min_nights, max_nights=l.max_nights, advance_notice_days=l.advance_notice_days,
    )


@router.get("/{listing_id}/quote", response_model=schemas.QuoteOut)
def get_quote(listing_id: int, check_in: date, check_out: date, guests: int = Query(1, ge=1),
              pets: int = Query(0, ge=0), db: Session = Depends(get_db),
              user: models.User | None = Depends(services.optional_user)):
    l = db.get(models.Listing, listing_id)
    if not l or l.status != "published":
        raise HTTPException(404, "Listing not found")
    services.validate_stay(l, check_in, check_out, guests, pets)
    return services.quote(l, check_in, check_out, guests, pets,
                          services.calendar_overrides(db, l.id, check_in, check_out),
                          welcome=services.welcome_pct(db, user))


@router.get("/{listing_id}/calendar.ics")
def calendar_ics(listing_id: int, token: str, db: Session = Depends(get_db)):
    """Public iCal feed (secret token in the URL) so hosts can subscribe from Google / Apple calendar."""
    l = db.get(models.Listing, listing_id)
    if not l or token != l.ical_token:
        raise HTTPException(404, "Calendar not found")
    today = date.today()
    bookings = db.scalars(select(models.Booking).where(
        models.Booking.listing_id == l.id, models.Booking.status == "confirmed",
        models.Booking.check_out >= today)).all()
    blocked = db.scalars(select(models.CalendarDay.day).where(
        models.CalendarDay.listing_id == l.id, models.CalendarDay.blocked.is_(True),
        models.CalendarDay.day >= today)).all()
    body = ical.build_ics(l.title, f"listing{l.id}", [(b.check_in, b.check_out, "Reserved") for b in bookings],
                          services.merge_days(list(blocked)))
    return Response(body, media_type="text/calendar",
                    headers={"Content-Disposition": f'inline; filename="stayly-{l.id}.ics"'})
