"""User profiles: edit my profile, become a host, public profiles."""
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from .. import models, reviewing, schemas, services
from ..database import get_db

router = APIRouter(prefix="/api/users", tags=["users"])


@router.get("/me", response_model=schemas.UserOut)
def me(user: models.User = Depends(services.current_user)):
    return user


@router.put("/me", response_model=schemas.UserOut)
def update_me(body: schemas.ProfileUpdate, db: Session = Depends(get_db),
              user: models.User = Depends(services.current_user)):
    for field, value in body.model_dump(exclude_unset=True).items():
        if value is None:
            continue
        setattr(user, field, value.strip() if isinstance(value, str) else value)
    db.commit()
    db.refresh(user)
    return user


@router.post("/me/become-host", response_model=schemas.UserOut)
def become_host(db: Session = Depends(get_db), user: models.User = Depends(services.current_user)):
    user.is_host = True
    db.commit()
    db.refresh(user)
    return user


@router.get("/{user_id}", response_model=schemas.PublicProfile)
def public_profile(user_id: int, db: Session = Depends(get_db),
                   viewer: models.User | None = Depends(services.optional_user)):
    u = db.get(models.User, user_id)
    if not u or u.is_suspended:
        raise HTTPException(404, "User not found")

    L = models.Listing
    listings = db.scalars(
        select(L).where(L.host_id == u.id, L.status == "published").order_by(L.id)
        .options(selectinload(L.images), selectinload(L.host))
    ).all() if u.is_host else []

    # rating across the host's listings (public guest reviews only)
    q = select(func.avg(models.Review.rating), func.count()).join(L, L.id == models.Review.listing_id).where(L.host_id == u.id)
    avg, cnt = db.execute(reviewing.public_guest_reviews(q)).one()

    trips = db.scalar(select(func.count()).select_from(models.Booking).where(
        models.Booking.guest_id == u.id, models.Booking.status == "confirmed",
        models.Booking.check_out < date.today())) or 0

    # what hosts wrote about this person as a guest
    rq = (
        select(models.Review).join(models.Booking, models.Booking.id == models.Review.booking_id)
        .where(models.Review.author_role == "host", models.Booking.guest_id == u.id, reviewing.public_clause())
        .order_by(models.Review.created_at.desc()).limit(10)
        .options(selectinload(models.Review.user))
    )
    host_reviews = db.scalars(rq).all()

    return schemas.PublicProfile(
        id=u.id, name=u.name, avatar_url=u.avatar_url, bio=u.bio, languages=u.languages,
        is_host=u.is_host, is_superhost=u.is_superhost, email_verified=u.email_verified, joined_at=u.joined_at,
        stats=schemas.ProfileStats(
            listing_count=len(listings), reviews_received=cnt or 0,
            rating=round(float(avg), 2) if avg is not None else None,
            response_rate=reviewing.response_rate(db, u.id) if u.is_host else None,
            trips_completed=trips,
        ),
        listings=services.build_cards(db, list(listings), viewer),
        reviews_as_guest=[services.review_out(r) for r in host_reviews],
    )
