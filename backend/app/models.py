"""SQLAlchemy models.

Schema overview
---------------
users            1 --- * listings        (host owns listings)
users            1 --- * bookings        (guest makes bookings)
listings         1 --- * bookings
listings         1 --- * listing_images
listings         * --- * amenities       (via listing_amenities)
listings         1 --- * calendar_days   (host blocks / per-night price overrides)
bookings         1 --- 0..2 reviews      (one by the guest, one by the host - double-blind)
users            1 --- * wishlists  1 --- * wishlist_items * --- 1 listings
listings/guest/host -> conversations 1 --- * messages
users            1 --- * notifications,  auth_tokens,  reports
"""
import secrets
from datetime import date, datetime, timezone

from sqlalchemy import (
    JSON, Boolean, CheckConstraint, Column, Date, DateTime, Float, ForeignKey, Index, Integer,
    String, Table, Text, UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def utcnow() -> datetime:
    """Naive UTC timestamp (SQLite has no tz support); replaces the deprecated datetime.utcnow()."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _token() -> str:
    return secrets.token_urlsafe(18)


listing_amenities = Table(
    "listing_amenities",
    Base.metadata,
    Column("listing_id", ForeignKey("listings.id", ondelete="CASCADE"), primary_key=True),
    Column("amenity_id", ForeignKey("amenities.id", ondelete="CASCADE"), primary_key=True),
)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(150), unique=True)
    password_hash: Mapped[str] = mapped_column(String(200), default="")
    avatar_url: Mapped[str] = mapped_column(String(300), default="")
    bio: Mapped[str] = mapped_column(Text, default="")
    phone: Mapped[str] = mapped_column(String(30), default="")
    languages: Mapped[str] = mapped_column(String(120), default="English")  # comma separated
    is_host: Mapped[bool] = mapped_column(Boolean, default=False)
    is_superhost: Mapped[bool] = mapped_column(Boolean, default=False)
    superhost_evaluated_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    is_admin: Mapped[bool] = mapped_column(Boolean, default=False)
    is_suspended: Mapped[bool] = mapped_column(Boolean, default=False)
    email_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    totp_secret: Mapped[str | None] = mapped_column(String(64), nullable=True)
    totp_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    joined_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    listings = relationship("Listing", back_populates="host", cascade="all, delete-orphan")
    bookings = relationship("Booking", back_populates="guest")


class AuthToken(Base):
    """One-time tokens for password reset and e-mail verification (only the hash is stored)."""
    __tablename__ = "auth_tokens"
    __table_args__ = (Index("ix_auth_tokens_hash", "token_hash"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    kind: Mapped[str] = mapped_column(String(20))  # reset | verify
    token_hash: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    used_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class Notification(Base):
    __tablename__ = "notifications"
    __table_args__ = (Index("ix_notifications_user", "user_id", "read", "created_at"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    kind: Mapped[str] = mapped_column(String(30))  # booking | review | message | account | system
    title: Mapped[str] = mapped_column(String(160))
    body: Mapped[str] = mapped_column(Text, default="")
    link: Mapped[str] = mapped_column(String(300), default="")
    read: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class Amenity(Base):
    __tablename__ = "amenities"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80), unique=True)
    icon: Mapped[str] = mapped_column(String(40), default="check")


class Listing(Base):
    __tablename__ = "listings"
    __table_args__ = (
        CheckConstraint("price_per_night > 0", name="ck_price_positive"),
        CheckConstraint("max_guests > 0", name="ck_guests_positive"),
        CheckConstraint("min_nights >= 1", name="ck_min_nights"),
        Index("ix_listings_city", "city"),
        Index("ix_listings_category", "category"),
        Index("ix_listings_price", "price_per_night"),
        Index("ix_listings_geo", "latitude", "longitude"),
        Index("ix_listings_status", "status"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    host_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    status: Mapped[str] = mapped_column(String(12), default="published")  # published | unlisted
    title: Mapped[str] = mapped_column(String(150))
    description: Mapped[str] = mapped_column(Text)
    property_type: Mapped[str] = mapped_column(String(40))  # House / Apartment / Cabin ...
    room_type: Mapped[str] = mapped_column(String(20), default="entire_home")
    category: Mapped[str] = mapped_column(String(40))  # Beachfront / Cabins / Trending ...
    city: Mapped[str] = mapped_column(String(80))
    neighbourhood: Mapped[str] = mapped_column(String(80), default="")
    state: Mapped[str] = mapped_column(String(80), default="")
    country: Mapped[str] = mapped_column(String(80))
    latitude: Mapped[float] = mapped_column(Float, default=0.0)
    longitude: Mapped[float] = mapped_column(Float, default=0.0)

    # pricing
    price_per_night: Mapped[int] = mapped_column(Integer)  # INR
    weekend_price: Mapped[int | None] = mapped_column(Integer, nullable=True)  # Fri & Sat nights
    cleaning_fee: Mapped[int] = mapped_column(Integer, default=0)
    weekly_discount_pct: Mapped[int] = mapped_column(Integer, default=0)   # stays of 7+ nights
    monthly_discount_pct: Mapped[int] = mapped_column(Integer, default=0)  # stays of 28+ nights
    extra_guest_fee: Mapped[int] = mapped_column(Integer, default=0)       # per extra guest per night
    extra_guest_after: Mapped[int | None] = mapped_column(Integer, nullable=True)  # guests included in price
    pet_fee: Mapped[int] = mapped_column(Integer, default=0)               # flat, per stay

    # space
    max_guests: Mapped[int] = mapped_column(Integer, default=2)
    bedrooms: Mapped[int] = mapped_column(Integer, default=1)
    beds: Mapped[int] = mapped_column(Integer, default=1)
    bathrooms: Mapped[int] = mapped_column(Integer, default=1)
    sleeping_arrangements: Mapped[list] = mapped_column(JSON, default=list)  # [{"room": "Bedroom 1", "beds": "1 queen bed"}]

    # rules & policies
    house_rules: Mapped[str] = mapped_column(Text, default="")
    safety_notes: Mapped[str] = mapped_column(Text, default="")
    check_in_time: Mapped[str] = mapped_column(String(5), default="15:00")
    check_out_time: Mapped[str] = mapped_column(String(5), default="11:00")
    pets_allowed: Mapped[bool] = mapped_column(Boolean, default=False)
    smoking_allowed: Mapped[bool] = mapped_column(Boolean, default=False)
    events_allowed: Mapped[bool] = mapped_column(Boolean, default=False)
    self_check_in: Mapped[bool] = mapped_column(Boolean, default=False)
    cancellation_policy: Mapped[str] = mapped_column(String(12), default="flexible")  # shown to guests (refund logic is out of scope)
    min_nights: Mapped[int] = mapped_column(Integer, default=1)
    max_nights: Mapped[int] = mapped_column(Integer, default=90)
    advance_notice_days: Mapped[int] = mapped_column(Integer, default=0)

    ical_token: Mapped[str] = mapped_column(String(40), default=_token)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    host = relationship("User", back_populates="listings")
    images = relationship(
        "ListingImage", back_populates="listing", cascade="all, delete-orphan",
        order_by="ListingImage.position",
    )
    amenities = relationship("Amenity", secondary=listing_amenities, lazy="selectin")
    bookings = relationship("Booking", back_populates="listing", cascade="all, delete-orphan")
    reviews = relationship("Review", back_populates="listing", cascade="all, delete-orphan")
    calendar_days = relationship("CalendarDay", cascade="all, delete-orphan")


class ListingImage(Base):
    __tablename__ = "listing_images"

    id: Mapped[int] = mapped_column(primary_key=True)
    listing_id: Mapped[int] = mapped_column(ForeignKey("listings.id", ondelete="CASCADE"))
    url: Mapped[str] = mapped_column(String(500))
    caption: Mapped[str] = mapped_column(String(80), default="")  # room label for the photo tour
    position: Mapped[int] = mapped_column(Integer, default=0)

    listing = relationship("Listing", back_populates="images")


class CalendarDay(Base):
    """Host overrides for a single night: blocked and/or a custom price."""
    __tablename__ = "calendar_days"
    __table_args__ = (UniqueConstraint("listing_id", "day", name="uq_calendar_listing_day"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    listing_id: Mapped[int] = mapped_column(ForeignKey("listings.id", ondelete="CASCADE"), index=True)
    day: Mapped[date] = mapped_column(Date)
    blocked: Mapped[bool] = mapped_column(Boolean, default=False)
    price: Mapped[int | None] = mapped_column(Integer, nullable=True)


class Booking(Base):
    __tablename__ = "bookings"
    __table_args__ = (
        CheckConstraint("check_out > check_in", name="ck_dates_order"),
        Index("ix_bookings_listing_dates", "listing_id", "check_in", "check_out"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    listing_id: Mapped[int] = mapped_column(ForeignKey("listings.id", ondelete="CASCADE"))
    guest_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    check_in: Mapped[date] = mapped_column(Date)
    check_out: Mapped[date] = mapped_column(Date)
    guests: Mapped[int] = mapped_column(Integer, default=1)   # adults + children
    infants: Mapped[int] = mapped_column(Integer, default=0)
    pets: Mapped[int] = mapped_column(Integer, default=0)
    nights: Mapped[int] = mapped_column(Integer)
    subtotal: Mapped[int] = mapped_column(Integer)
    discount: Mapped[int] = mapped_column(Integer, default=0)
    cleaning_fee: Mapped[int] = mapped_column(Integer, default=0)
    extra_fees: Mapped[int] = mapped_column(Integer, default=0)  # extra-guest + pet fees
    service_fee: Mapped[int] = mapped_column(Integer, default=0)
    total: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(20), default="confirmed")  # confirmed / cancelled
    confirmation_code: Mapped[str] = mapped_column(String(12), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    listing = relationship("Listing", back_populates="bookings")
    guest = relationship("User", back_populates="bookings")
    reviews = relationship("Review", back_populates="booking")


class BookingNight(Base):
    """One row per night of every *confirmed* booking.

    The primary key (listing_id, night) is the database-level double-booking guard: two overlapping
    bookings would need the same night twice, so the second INSERT fails no matter which worker /
    process issued it. Rows are removed when the booking is cancelled.
    """
    __tablename__ = "booking_nights"
    __table_args__ = (Index("ix_booking_nights_booking", "booking_id"),)

    listing_id: Mapped[int] = mapped_column(ForeignKey("listings.id", ondelete="CASCADE"), primary_key=True)
    night: Mapped[date] = mapped_column(Date, primary_key=True)
    booking_id: Mapped[int] = mapped_column(ForeignKey("bookings.id", ondelete="CASCADE"))


class Review(Base):
    """A review of a completed stay. Each booking can hold one review by the guest and one by the host.

    Double-blind: a review is hidden until the counterpart has also reviewed, or the
    14-day window after check-out has ended (see reviewing.public_clause).
    """
    __tablename__ = "reviews"
    __table_args__ = (
        CheckConstraint("rating BETWEEN 1 AND 5", name="ck_rating_range"),
        UniqueConstraint("booking_id", "author_role", name="uq_review_booking_role"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    listing_id: Mapped[int] = mapped_column(ForeignKey("listings.id", ondelete="CASCADE"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))  # author
    booking_id: Mapped[int | None] = mapped_column(ForeignKey("bookings.id", ondelete="SET NULL"), nullable=True)
    author_role: Mapped[str] = mapped_column(String(5), default="guest")  # guest | host
    rating: Mapped[int] = mapped_column(Integer)
    comment: Mapped[str] = mapped_column(Text)
    cleanliness: Mapped[int | None] = mapped_column(Integer, nullable=True)
    accuracy: Mapped[int | None] = mapped_column(Integer, nullable=True)
    checkin: Mapped[int | None] = mapped_column(Integer, nullable=True)
    communication: Mapped[int | None] = mapped_column(Integer, nullable=True)
    location: Mapped[int | None] = mapped_column(Integer, nullable=True)
    value: Mapped[int | None] = mapped_column(Integer, nullable=True)
    private_feedback: Mapped[str] = mapped_column(Text, default="")  # only the host / admins see this
    host_reply: Mapped[str] = mapped_column(Text, default="")
    host_reply_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    published_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    listing = relationship("Listing", back_populates="reviews")
    user = relationship("User")
    booking = relationship("Booking", back_populates="reviews")


class Wishlist(Base):
    __tablename__ = "wishlists"
    __table_args__ = (UniqueConstraint("user_id", "name", name="uq_wishlist_user_name"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(60))
    share_token: Mapped[str] = mapped_column(String(40), default=_token, unique=True)
    shared: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    items = relationship("WishlistItem", back_populates="wishlist", cascade="all, delete-orphan",
                         order_by="WishlistItem.created_at.desc()")


class WishlistItem(Base):
    __tablename__ = "wishlist_items"
    __table_args__ = (UniqueConstraint("wishlist_id", "listing_id", name="uq_wishlist_item"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    wishlist_id: Mapped[int] = mapped_column(ForeignKey("wishlists.id", ondelete="CASCADE"))
    listing_id: Mapped[int] = mapped_column(ForeignKey("listings.id", ondelete="CASCADE"))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    wishlist = relationship("Wishlist", back_populates="items")
    listing = relationship("Listing")


class Conversation(Base):
    """A message thread between one guest and the host of one listing."""
    __tablename__ = "conversations"
    __table_args__ = (UniqueConstraint("listing_id", "guest_id", name="uq_conversation_listing_guest"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    listing_id: Mapped[int] = mapped_column(ForeignKey("listings.id", ondelete="CASCADE"))
    guest_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    host_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    last_message_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    listing = relationship("Listing")
    guest = relationship("User", foreign_keys=[guest_id])
    host = relationship("User", foreign_keys=[host_id])
    messages = relationship("Message", back_populates="conversation", cascade="all, delete-orphan",
                            order_by="Message.id")


class Message(Base):
    __tablename__ = "messages"
    __table_args__ = (Index("ix_messages_conv", "conversation_id", "id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    conversation_id: Mapped[int] = mapped_column(ForeignKey("conversations.id", ondelete="CASCADE"))
    sender_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    body: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    read_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    conversation = relationship("Conversation", back_populates="messages")


class Report(Base):
    """User reports (listing / user) and support requests, handled in the admin console."""
    __tablename__ = "reports"

    id: Mapped[int] = mapped_column(primary_key=True)
    reporter_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    kind: Mapped[str] = mapped_column(String(10))  # listing | user | support
    target_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    reason: Mapped[str] = mapped_column(String(60))
    details: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(12), default="open")  # open | resolved | dismissed
    resolution_note: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    reporter = relationship("User")
