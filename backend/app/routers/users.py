"""User profiles: create/sign in with your own profile, fetch the current one."""
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import models, schemas, services
from ..database import get_db

router = APIRouter(prefix="/api/users", tags=["users"])


@router.get("", response_model=list[schemas.UserOut])
def users(db: Session = Depends(get_db)):
    return db.scalars(select(models.User).order_by(models.User.id)).all()


@router.post("", response_model=schemas.UserOut)
def sign_in_with_own_profile(payload: schemas.UserCreate, db: Session = Depends(get_db)):
    """Create or return a real user profile chosen by the visitor.

    Email identifies the profile. Choosing Host upgrades a guest profile;
    an existing host is never downgraded (their listings must keep working).
    """
    name = payload.name.strip()
    email = payload.email.strip().lower()
    if not name or "@" not in email:
        raise HTTPException(400, "A valid name and email are required")

    existing = db.scalar(select(models.User).where(models.User.email == email))
    if existing:
        existing.name = name
        existing.is_host = existing.is_host or payload.is_host
        if payload.avatar_url:
            existing.avatar_url = payload.avatar_url
        db.commit()
        db.refresh(existing)
        return existing

    user = models.User(
        name=name,
        email=email,
        avatar_url=payload.avatar_url or f"https://i.pravatar.cc/150?u={email}",
        bio="",
        is_host=payload.is_host,
        is_superhost=False,
        joined_at=datetime.utcnow(),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.get("/me", response_model=schemas.UserOut)
def me(user: models.User = Depends(services.current_user)):
    return user
