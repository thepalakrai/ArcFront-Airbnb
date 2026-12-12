"""Public listing endpoints: search / filter / paginate, detail, availability, quote."""
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from .. import models, schemas, services
from ..database import get_db

router = APIRouter(prefix="/api/listings", tags=["listings"])


@router.get("", response_model=schemas.ListingPage)
def search_listings(
    location: str | None = None,
    category: str | None = None,
    property_types: list[str] = Query(default=[]),
    amenity_ids: list[int] = Query(default=[]),
    min_price: int | None = None,
    max_price: int | None = None,
    guests: int | None = None,
    bedrooms: int | None = None,
    check_in: date | None = None,
    check_out: date | None = None,
    sort: str = "recommended",
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=60),
    db: Session = Depends(get_db),
    user: models.User | None = Depends(services.optional_user),
):
    L = models.Listing
    stmt = select(L).options(selectinload(L.images), selectinload(L.host))

    if location:
        like = f"%{location.strip()}%"
        stmt = stmt.where(or_(L.city.ilike(like), L.state.ilike(like), L.country.ilike(like), L.title.ilike(like)))
    if category and category != "all":
        stmt = stmt.where(L.category == category)
    if property_types:
        stmt = stmt.where(L.property_type.in_(property_types))
    if min_price is not None:
        stmt = stmt.where(L.price_per_night >= min_price)
    if max_price is not None:
        stmt = stmt.where(L.price_per_night <= max_price)
    if guests:
        stmt = stmt.where(L.max_guests >= guests)
    if bedrooms:
        stmt = stmt.where(L.bedrooms >= bedrooms)
    # must have ALL selected amenities
    for aid in amenity_ids:
        stmt = stmt.where(L.amenities.any(models.Amenity.id == aid))
    # hide listings already booked for the requested range
    if check_in and check_out:
        if check_out <= check_in:
            raise HTTPException(422, "Check-out must be after check-in")
        busy = select(models.Booking.listing_id).where(
            models.Booking.status == "confirmed",
            models.Booking.check_in < check_out,
            models.Booking.check_out > check_in,
        )
        stmt = stmt.where(L.id.not_in(busy))

    total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery()))

    if sort == "price_asc":
        stmt = stmt.order_by(L.price_per_night.asc(), L.id)
    elif sort == "price_desc":
        stmt = stmt.order_by(L.price_per_night.desc(), L.id)
    elif sort == "newest":
        stmt = stmt.order_by(L.created_at.desc(), L.id)
    else:
        stmt = stmt.order_by(L.id)

    rows = db.scalars(stmt.offset((page - 1) * page_size).limit(page_size)).all()
    stats = services.rating_stats(db, [r.id for r in rows])
    wished = services.wished_ids(db, user)
    items = [services.to_card(r, stats, wished) for r in rows]

    if sort == "rating":
        items.sort(key=lambda c: (c.rating or 0), reverse=True)

    return schemas.ListingPage(
        items=items, total=total, page=page, page_size=page_size,
        has_more=page * page_size < total,
    )


@router.get("/meta/filters")
def filter_meta(db: Session = Depends(get_db)):
    """Data needed to build the filter modal."""
    amenities = db.scalars(select(models.Amenity).order_by(models.Amenity.name)).all()
    types = db.scalars(select(models.Listing.property_type).distinct().order_by(models.Listing.property_type)).all()
    cats = db.scalars(select(models.Listing.category).distinct().order_by(models.Listing.category)).all()
    lo, hi = db.execute(select(func.min(models.Listing.price_per_night), func.max(models.Listing.price_per_night))).one()
    return {
        "amenities": [schemas.AmenityOut.model_validate(a) for a in amenities],
        "property_types": list(types),
        "categories": list(cats),
        "min_price": lo or 0,
        "max_price": hi or 0,
    }


@router.get("/meta/locations")
def location_suggestions(q: str = "", db: Session = Depends(get_db)):
    """Autocomplete for the search bar's 'Where' field."""
    stmt = select(models.Listing.city, models.Listing.state, models.Listing.country).distinct()
    if q:
        stmt = stmt.where(models.Listing.city.ilike(f"%{q}%"))
    rows = db.execute(stmt.order_by(models.Listing.city).limit(8)).all()
    return [{"city": c, "state": s, "country": co} for c, s, co in rows]


@router.get("/{listing_id}", response_model=schemas.ListingDetail)
def get_listing(
    listing_id: int,
    db: Session = Depends(get_db),
    user: models.User | None = Depends(services.optional_user),
):
    L = models.Listing
    l = db.scalar(
        select(L).where(L.id == listing_id).options(
            selectinload(L.images), selectinload(L.host),
            selectinload(L.reviews).selectinload(models.Review.user),
        )
    )
    if not l:
        raise HTTPException(404, "Listing not found")
    stats = services.rating_stats(db, [l.id])
    rating, count = stats.get(l.id, (None, 0))
    breakdown = {s: 0 for s in range(1, 6)}
    for r in l.reviews:
        breakdown[r.rating] += 1
    reviews = sorted(l.reviews, key=lambda r: r.created_at, reverse=True)
    detail = schemas.ListingDetail.model_validate(l)
    detail.rating = rating
    detail.review_count = count
    detail.rating_breakdown = breakdown
    detail.reviews = [schemas.ReviewOut.model_validate(r) for r in reviews]
    detail.is_wishlisted = l.id in services.wished_ids(db, user)
    return detail


@router.get("/{listing_id}/availability", response_model=schemas.AvailabilityOut)
def availability(listing_id: int, db: Session = Depends(get_db)):
    if not db.get(models.Listing, listing_id):
        raise HTTPException(404, "Listing not found")
    rows = db.scalars(
        select(models.Booking).where(
            models.Booking.listing_id == listing_id,
            models.Booking.status == "confirmed",
            models.Booking.check_out >= date.today(),
        ).order_by(models.Booking.check_in)
    ).all()
    return schemas.AvailabilityOut(
        listing_id=listing_id,
        booked=[schemas.BookedRange(check_in=b.check_in, check_out=b.check_out) for b in rows],
    )


@router.get("/{listing_id}/quote", response_model=schemas.QuoteOut)
def get_quote(listing_id: int, check_in: date, check_out: date, db: Session = Depends(get_db)):
    l = db.get(models.Listing, listing_id)
    if not l:
        raise HTTPException(404, "Listing not found")
    if check_out <= check_in:
        raise HTTPException(422, "Check-out must be after check-in")
    return services.quote(l, check_in, check_out)
