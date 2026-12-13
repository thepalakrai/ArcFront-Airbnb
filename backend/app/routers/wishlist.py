"""Wishlists: the quick-save heart (legacy /api/wishlist) and named, shareable collections (/api/wishlists)."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from .. import models, schemas, services
from ..database import get_db

router = APIRouter(prefix="/api/wishlist", tags=["wishlist"])
collections = APIRouter(prefix="/api/wishlists", tags=["wishlists"])

DEFAULT_NAME = "Favorites"


def _default_list(db: Session, user: models.User) -> models.Wishlist:
    wl = db.scalar(select(models.Wishlist).where(models.Wishlist.user_id == user.id,
                                                 models.Wishlist.name == DEFAULT_NAME))
    if not wl:
        wl = models.Wishlist(user_id=user.id, name=DEFAULT_NAME)
        db.add(wl)
        db.flush()
    return wl


def _own(db: Session, wid: int, user: models.User) -> models.Wishlist:
    wl = db.get(models.Wishlist, wid)
    if not wl or wl.user_id != user.id:
        raise HTTPException(404, "Wishlist not found")
    return wl


def _cards(db: Session, wl: models.Wishlist, viewer: models.User | None) -> list[schemas.ListingCard]:
    ids = [i.listing_id for i in wl.items]
    if not ids:
        return []
    L = models.Listing
    rows = {l.id: l for l in db.scalars(select(L).where(L.id.in_(ids), L.status == "published")
                                        .options(selectinload(L.images), selectinload(L.host))).all()}
    ordered = [rows[i] for i in ids if i in rows]
    return services.build_cards(db, ordered, viewer)


# ----------------------------------------------------------- quick-save heart (one tap)
@router.get("", response_model=list[schemas.ListingCard])
def my_wishlist(db: Session = Depends(get_db), user: models.User = Depends(services.current_user)):
    """Every listing I've saved, across all my lists, newest first."""
    L = models.Listing
    item_ids = db.execute(
        select(models.WishlistItem.listing_id, models.WishlistItem.created_at)
        .join(models.Wishlist).where(models.Wishlist.user_id == user.id)
        .order_by(models.WishlistItem.created_at.desc())).all()
    seen: list[int] = []
    for lid, _ in item_ids:
        if lid not in seen:
            seen.append(lid)
    if not seen:
        return []
    rows = {l.id: l for l in db.scalars(select(L).where(L.id.in_(seen), L.status == "published")
                                        .options(selectinload(L.images), selectinload(L.host))).all()}
    return services.build_cards(db, [rows[i] for i in seen if i in rows], user)


@router.post("/{listing_id}", status_code=201)
def add(listing_id: int, db: Session = Depends(get_db), user: models.User = Depends(services.current_user)):
    l = db.get(models.Listing, listing_id)
    if not l or l.status != "published":
        raise HTTPException(404, "Listing not found")
    if listing_id not in services.wished_ids(db, user):
        wl = _default_list(db, user)
        db.add(models.WishlistItem(wishlist_id=wl.id, listing_id=listing_id))
        try:
            db.commit()
        except IntegrityError:   # double-tap race: already saved
            db.rollback()
    return {"wishlisted": True}


@router.delete("/{listing_id}")
def remove(listing_id: int, db: Session = Depends(get_db), user: models.User = Depends(services.current_user)):
    items = db.scalars(
        select(models.WishlistItem).join(models.Wishlist)
        .where(models.Wishlist.user_id == user.id, models.WishlistItem.listing_id == listing_id)).all()
    for it in items:
        db.delete(it)
    db.commit()
    return {"wishlisted": False}


# ----------------------------------------------------------- named collections
@collections.get("", response_model=list[schemas.WishlistSummary])
def list_wishlists(listing_id: int | None = None, db: Session = Depends(get_db),
                   user: models.User = Depends(services.current_user)):
    lists = db.scalars(
        select(models.Wishlist).where(models.Wishlist.user_id == user.id).order_by(models.Wishlist.created_at)
        .options(selectinload(models.Wishlist.items).selectinload(models.WishlistItem.listing)
                 .selectinload(models.Listing.images))).all()
    out = []
    for wl in lists:
        cover = next((i.listing.images[0].url for i in wl.items if i.listing.images), None)
        out.append(schemas.WishlistSummary(
            id=wl.id, name=wl.name, count=len(wl.items), cover_image=cover, shared=wl.shared,
            share_token=wl.share_token if wl.shared else None,
            has_listing=listing_id is not None and any(i.listing_id == listing_id for i in wl.items)))
    return out


@collections.post("", response_model=schemas.WishlistSummary, status_code=201)
def create_wishlist(body: schemas.WishlistIn, db: Session = Depends(get_db),
                    user: models.User = Depends(services.current_user)):
    wl = models.Wishlist(user_id=user.id, name=body.name.strip())
    db.add(wl)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "You already have a wishlist with that name")
    return schemas.WishlistSummary(id=wl.id, name=wl.name, count=0)


# declared before /{wishlist_id} so "shared" isn't parsed as an id
@collections.get("/shared/{token}", response_model=schemas.WishlistDetail)
def shared_wishlist(token: str, db: Session = Depends(get_db),
                    viewer: models.User | None = Depends(services.optional_user)):
    wl = db.scalar(select(models.Wishlist).where(models.Wishlist.share_token == token, models.Wishlist.shared.is_(True)))
    if not wl:
        raise HTTPException(404, "This wishlist isn't shared")
    owner = db.get(models.User, wl.user_id)
    return schemas.WishlistDetail(id=wl.id, name=wl.name, shared=True, share_token=wl.share_token,
                                  owner_name=owner.name, items=_cards(db, wl, viewer))


@collections.get("/{wishlist_id}", response_model=schemas.WishlistDetail)
def get_wishlist(wishlist_id: int, db: Session = Depends(get_db), user: models.User = Depends(services.current_user)):
    wl = _own(db, wishlist_id, user)
    return schemas.WishlistDetail(id=wl.id, name=wl.name, shared=wl.shared,
                                  share_token=wl.share_token if wl.shared else None,
                                  owner_name=user.name, items=_cards(db, wl, user))


@collections.patch("/{wishlist_id}", response_model=schemas.WishlistSummary)
def rename_wishlist(wishlist_id: int, body: schemas.WishlistIn, db: Session = Depends(get_db),
                    user: models.User = Depends(services.current_user)):
    wl = _own(db, wishlist_id, user)
    wl.name = body.name.strip()
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "You already have a wishlist with that name")
    return schemas.WishlistSummary(id=wl.id, name=wl.name, count=len(wl.items), shared=wl.shared,
                                   share_token=wl.share_token if wl.shared else None)


@collections.delete("/{wishlist_id}", status_code=204)
def delete_wishlist(wishlist_id: int, db: Session = Depends(get_db), user: models.User = Depends(services.current_user)):
    db.delete(_own(db, wishlist_id, user))
    db.commit()


@collections.put("/{wishlist_id}/share", response_model=schemas.WishlistSummary)
def share_wishlist(wishlist_id: int, body: schemas.SharedIn, db: Session = Depends(get_db),
                   user: models.User = Depends(services.current_user)):
    """Turn the public read-only link on or off."""
    wl = _own(db, wishlist_id, user)
    wl.shared = body.shared
    db.commit()
    return schemas.WishlistSummary(id=wl.id, name=wl.name, count=len(wl.items), shared=wl.shared,
                                   share_token=wl.share_token if wl.shared else None)


@collections.post("/{wishlist_id}/items/{listing_id}", status_code=201)
def add_item(wishlist_id: int, listing_id: int, db: Session = Depends(get_db),
             user: models.User = Depends(services.current_user)):
    wl = _own(db, wishlist_id, user)
    l = db.get(models.Listing, listing_id)
    if not l or l.status != "published":
        raise HTTPException(404, "Listing not found")
    if not any(i.listing_id == listing_id for i in wl.items):
        db.add(models.WishlistItem(wishlist_id=wl.id, listing_id=listing_id))
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
    return {"saved": True}


@collections.delete("/{wishlist_id}/items/{listing_id}")
def remove_item(wishlist_id: int, listing_id: int, db: Session = Depends(get_db),
                user: models.User = Depends(services.current_user)):
    wl = _own(db, wishlist_id, user)
    for it in wl.items:
        if it.listing_id == listing_id:
            db.delete(it)
    db.commit()
    return {"saved": False}
