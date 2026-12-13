"""In-app notifications (bell icon + notification centre)."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from .. import models, schemas, services
from ..database import get_db

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


def _unread(db: Session, user: models.User) -> int:
    return db.scalar(select(func.count()).select_from(models.Notification).where(
        models.Notification.user_id == user.id, models.Notification.read.is_(False))) or 0


@router.get("", response_model=schemas.NotificationPage)
def list_notifications(unread_only: bool = False, limit: int = Query(30, ge=1, le=100),
                       db: Session = Depends(get_db), user: models.User = Depends(services.current_user)):
    N = models.Notification
    q = select(N).where(N.user_id == user.id)
    if unread_only:
        q = q.where(N.read.is_(False))
    rows = db.scalars(q.order_by(N.created_at.desc(), N.id.desc()).limit(limit)).all()
    return schemas.NotificationPage(items=list(rows), unread=_unread(db, user))


@router.get("/unread-count")
def unread_count(db: Session = Depends(get_db), user: models.User = Depends(services.current_user)):
    return {"unread": _unread(db, user)}


@router.post("/read-all")
def read_all(db: Session = Depends(get_db), user: models.User = Depends(services.current_user)):
    db.execute(update(models.Notification).where(models.Notification.user_id == user.id,
                                                 models.Notification.read.is_(False)).values(read=True))
    db.commit()
    return {"unread": 0}


@router.post("/{notification_id}/read")
def mark_read(notification_id: int, db: Session = Depends(get_db), user: models.User = Depends(services.current_user)):
    n = db.get(models.Notification, notification_id)
    if not n or n.user_id != user.id:
        raise HTTPException(404, "Notification not found")
    n.read = True
    db.commit()
    return {"unread": _unread(db, user)}
