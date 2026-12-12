"""Wishlist (favourites) endpoints."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from .. import models, schemas, services
from ..database import get_db

router = APIRouter(prefix="/api/wishlist", tags=["wishlist"])


@router.get("", response_model=list[schemas.ListingCard])
def my_wishlist(db: Session = Depends(get_db), user: models.User = Depends(services.current_user)):
    L = models.Listing
    rows = db.scalars(
        select(L).join(models.WishlistItem, models.WishlistItem.listing_id == L.id)
        .where(models.WishlistItem.user_id == user.id)
        .order_by(models.WishlistItem.created_at.desc())
        .options(selectinload(L.images), selectinload(L.host))
    ).all()
    stats = services.rating_stats(db, [r.id for r in rows])
    return [services.to_card(r, stats, {r.id for r in rows}) for r in rows]


@router.post("/{listing_id}", status_code=201)
def add(listing_id: int, db: Session = Depends(get_db), user: models.User = Depends(services.current_user)):
    if not db.get(models.Listing, listing_id):
        raise HTTPException(404, "Listing not found")
    exists = db.scalar(select(models.WishlistItem).where(
        models.WishlistItem.user_id == user.id, models.WishlistItem.listing_id == listing_id))
    if not exists:
        db.add(models.WishlistItem(user_id=user.id, listing_id=listing_id))
        db.commit()
    return {"wishlisted": True}


@router.delete("/{listing_id}")
def remove(listing_id: int, db: Session = Depends(get_db), user: models.User = Depends(services.current_user)):
    item = db.scalar(select(models.WishlistItem).where(
        models.WishlistItem.user_id == user.id, models.WishlistItem.listing_id == listing_id))
    if item:
        db.delete(item)
        db.commit()
    return {"wishlisted": False}
