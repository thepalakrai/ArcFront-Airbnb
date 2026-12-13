"""Guest <-> host messaging. Polling-based (the client re-fetches every few seconds)."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from .. import models, schemas, services
from ..database import get_db
from ..models import utcnow

router = APIRouter(prefix="/api/messages", tags=["messages"])


def _msg(m: models.Message) -> schemas.ChatMessage:
    return schemas.ChatMessage(id=m.id, sender_id=m.sender_id, body=m.body, created_at=m.created_at,
                               read=m.read_at is not None)


def _partner(c: models.Conversation, me: models.User) -> models.User:
    return c.host if c.guest_id == me.id else c.guest


def _out(db: Session, c: models.Conversation, me: models.User) -> schemas.ConversationOut:
    last = c.messages[-1] if c.messages else None
    unread = sum(1 for m in c.messages if m.sender_id != me.id and m.read_at is None)
    p = _partner(c, me)
    return schemas.ConversationOut(
        id=c.id, listing_id=c.listing_id, listing_title=c.listing.title,
        listing_image=c.listing.images[0].url if c.listing.images else None,
        partner=schemas.ChatPartner(id=p.id, name=p.name, avatar_url=p.avatar_url, is_superhost=p.is_superhost),
        my_role="guest" if c.guest_id == me.id else "host",
        last_message=_msg(last) if last else None, unread_count=unread, last_message_at=c.last_message_at,
    )


def _mine(db: Session, cid: int, me: models.User) -> models.Conversation:
    c = db.scalar(select(models.Conversation).where(models.Conversation.id == cid).options(
        selectinload(models.Conversation.messages), selectinload(models.Conversation.listing).selectinload(models.Listing.images),
        selectinload(models.Conversation.guest), selectinload(models.Conversation.host)))
    if not c or me.id not in (c.guest_id, c.host_id):
        raise HTTPException(404, "Conversation not found")
    return c


@router.get("/conversations", response_model=list[schemas.ConversationOut])
def conversations(db: Session = Depends(get_db), me: models.User = Depends(services.current_user)):
    C = models.Conversation
    rows = db.scalars(
        select(C).where(or_(C.guest_id == me.id, C.host_id == me.id)).order_by(C.last_message_at.desc())
        .options(selectinload(C.messages), selectinload(C.listing).selectinload(models.Listing.images),
                 selectinload(C.guest), selectinload(C.host))).all()
    return [_out(db, c, me) for c in rows]


@router.get("/unread-count")
def unread_count(db: Session = Depends(get_db), me: models.User = Depends(services.current_user)):
    C, M = models.Conversation, models.Message
    n = db.scalar(select(func.count()).select_from(M).join(C, C.id == M.conversation_id).where(
        or_(C.guest_id == me.id, C.host_id == me.id), M.sender_id != me.id, M.read_at.is_(None)))
    return {"unread": n or 0}


@router.post("/conversations", response_model=schemas.ConversationDetail, status_code=201)
def start_conversation(body: schemas.StartConversationIn, db: Session = Depends(get_db),
                       me: models.User = Depends(services.current_user)):
    """Guest -> host inquiry. Re-uses the existing thread for this listing if there is one."""
    l = db.get(models.Listing, body.listing_id)
    if not l or (l.status != "published" and l.host_id != me.id):
        raise HTTPException(404, "Listing not found")
    if l.host_id == me.id:
        raise HTTPException(400, "You can't message yourself")
    c = db.scalar(select(models.Conversation).where(models.Conversation.listing_id == l.id,
                                                    models.Conversation.guest_id == me.id))
    if not c:
        c = models.Conversation(listing_id=l.id, guest_id=me.id, host_id=l.host_id)
        db.add(c)
        db.flush()
    db.add(models.Message(conversation_id=c.id, sender_id=me.id, body=body.body))
    c.last_message_at = utcnow()
    services.notify(db, l.host_id, "message", f"New message from {me.name}", body.body[:140],
                    link=f"/messages?c={c.id}", email=True)
    db.commit()
    return get_conversation(c.id, 0, db, me)


@router.get("/conversations/{conversation_id}", response_model=schemas.ConversationDetail)
def get_conversation(conversation_id: int, after_id: int = Query(0, ge=0), db: Session = Depends(get_db),
                     me: models.User = Depends(services.current_user)):
    """Messages (optionally only those after `after_id`, for cheap polling). Opening marks theirs as read."""
    c = _mine(db, conversation_id, me)
    now = utcnow()
    changed = False
    for m in c.messages:
        if m.sender_id != me.id and m.read_at is None:
            m.read_at, changed = now, True
    if changed:
        db.commit()
    base = _out(db, c, me)
    return schemas.ConversationDetail(**base.model_dump(), messages=[_msg(m) for m in c.messages if m.id > after_id])


@router.post("/conversations/{conversation_id}/messages", response_model=schemas.ChatMessage, status_code=201)
def send_message(conversation_id: int, body: schemas.MessageIn, db: Session = Depends(get_db),
                 me: models.User = Depends(services.current_user)):
    c = _mine(db, conversation_id, me)
    m = models.Message(conversation_id=c.id, sender_id=me.id, body=body.body)
    db.add(m)
    c.last_message_at = utcnow()
    other = c.host_id if c.guest_id == me.id else c.guest_id
    services.notify(db, other, "message", f"New message from {me.name}", body.body[:140],
                    link=f"/messages?c={c.id}")
    db.commit()
    db.refresh(m)
    return _msg(m)
