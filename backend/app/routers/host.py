"""Host experience: dashboard, listing CRUD, bookings on my listings."""
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from .. import models, schemas, services
from ..database import get_db

router = APIRouter(prefix="/api/host", tags=["host"])


def _own_listing(db: Session, listing_id: int, host: models.User) -> models.Listing:
    l = db.get(models.Listing, listing_id)
    if not l:
        raise HTTPException(404, "Listing not found")
    if l.host_id != host.id:
        raise HTTPException(403, "This isn't your listing")
    return l


def _apply(db: Session, l: models.Listing, body: schemas.ListingIn):
    for f in ("title", "description", "property_type", "category", "city", "state", "country",
              "latitude", "longitude", "price_per_night", "cleaning_fee", "max_guests",
              "bedrooms", "beds", "bathrooms"):
        setattr(l, f, getattr(body, f))
    l.amenities = list(db.scalars(
        select(models.Amenity).where(models.Amenity.id.in_(body.amenity_ids))
    )) if body.amenity_ids else []
    l.images.clear()
    for pos, url in enumerate(body.image_urls):
        l.images.append(models.ListingImage(url=url, position=pos))


@router.get("/amenities", response_model=list[schemas.AmenityOut])
def all_amenities(db: Session = Depends(get_db)):
    return db.scalars(select(models.Amenity).order_by(models.Amenity.name)).all()


@router.get("/stats", response_model=schemas.HostStats)
def stats(db: Session = Depends(get_db), host: models.User = Depends(services.require_host)):
    B = models.Booking
    base = select(B).join(models.Listing).where(models.Listing.host_id == host.id, B.status == "confirmed")
    total_listings = db.scalar(select(func.count()).select_from(models.Listing).where(models.Listing.host_id == host.id))
    sub = base.subquery()
    total_bookings = db.scalar(select(func.count()).select_from(sub))
    earnings = db.scalar(select(func.coalesce(func.sum(sub.c.subtotal + sub.c.cleaning_fee), 0)).select_from(sub))
    upcoming = db.scalar(select(func.count()).select_from(sub).where(sub.c.check_out >= date.today()))
    return schemas.HostStats(total_listings=total_listings, total_bookings=total_bookings,
                             upcoming_bookings=upcoming, total_earnings=earnings)


@router.get("/listings", response_model=list[schemas.ListingCard])
def my_listings(db: Session = Depends(get_db), host: models.User = Depends(services.require_host)):
    L = models.Listing
    rows = db.scalars(select(L).where(L.host_id == host.id).order_by(L.id.desc())
                      .options(selectinload(L.images), selectinload(L.host))).all()
    st = services.rating_stats(db, [r.id for r in rows])
    return [services.to_card(r, st, set()) for r in rows]


@router.get("/bookings", response_model=list[schemas.BookingOut])
def bookings_on_my_listings(db: Session = Depends(get_db), host: models.User = Depends(services.require_host)):
    B = models.Booking
    rows = db.scalars(
        select(B).join(models.Listing).where(models.Listing.host_id == host.id)
        .order_by(B.check_in.desc())
        .options(selectinload(B.listing).selectinload(models.Listing.images),
                 selectinload(B.guest), selectinload(B.review))
    ).all()
    return [services.booking_out(b) for b in rows]


@router.get("/listings/{listing_id}", response_model=schemas.ListingIn)
def get_for_edit(listing_id: int, db: Session = Depends(get_db), host: models.User = Depends(services.require_host)):
    l = _own_listing(db, listing_id, host)
    data = schemas.ListingIn.model_validate({
        **{c.name: getattr(l, c.name) for c in l.__table__.columns
           if c.name in schemas.ListingIn.model_fields},
        "image_urls": [i.url for i in l.images],
        "amenity_ids": [a.id for a in l.amenities],
    })
    return data


@router.post("/listings", response_model=schemas.ListingCard, status_code=201)
def create_listing(body: schemas.ListingIn, db: Session = Depends(get_db),
                   host: models.User = Depends(services.require_host)):
    l = models.Listing(host_id=host.id)
    _apply(db, l, body)
    db.add(l)
    db.commit()
    db.refresh(l)
    return services.to_card(l, {}, set())


@router.put("/listings/{listing_id}", response_model=schemas.ListingCard)
def update_listing(listing_id: int, body: schemas.ListingIn, db: Session = Depends(get_db),
                   host: models.User = Depends(services.require_host)):
    l = _own_listing(db, listing_id, host)
    _apply(db, l, body)
    db.commit()
    db.refresh(l)
    return services.to_card(l, services.rating_stats(db, [l.id]), set())


@router.delete("/listings/{listing_id}", status_code=204)
def delete_listing(listing_id: int, db: Session = Depends(get_db),
                   host: models.User = Depends(services.require_host)):
    l = _own_listing(db, listing_id, host)
    future = db.scalar(select(func.count()).select_from(models.Booking).where(
        models.Booking.listing_id == l.id, models.Booking.status == "confirmed",
        models.Booking.check_out >= date.today()))
    if future:
        raise HTTPException(409, "This listing has upcoming bookings and can't be deleted")
    db.delete(l)
    db.commit()
