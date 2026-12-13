"""Pydantic request / response schemas."""
import re
from datetime import date, datetime, timezone
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, PlainSerializer, field_validator, model_validator

from . import config

def _utc_iso(d: datetime) -> str:
    """The DB stores naive UTC; emit an explicit 'Z' so browsers don't read it as local time."""
    if d.tzinfo is None:
        d = d.replace(tzinfo=timezone.utc)
    return d.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


UtcDatetime = Annotated[datetime, PlainSerializer(_utc_iso, return_type=str, when_used="json")]

_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_TIME = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


def _http_url(v: str) -> str:
    v = v.strip()
    if not re.match(r"^https?://[^\s]+$", v, re.I) or len(v) > 500:
        raise ValueError("Must be an http(s) URL under 500 characters")
    return v


# ===================================================================== users / auth
class UserOut(ORM):
    """The signed-in user's own view (includes private fields)."""
    id: int
    name: str
    email: str
    avatar_url: str
    bio: str
    phone: str
    languages: str
    is_host: bool
    is_superhost: bool
    is_admin: bool
    email_verified: bool
    totp_enabled: bool
    joined_at: UtcDatetime


class HostOut(ORM):
    id: int
    name: str
    avatar_url: str
    bio: str
    is_superhost: bool
    joined_at: UtcDatetime
    languages: str = "English"
    email_verified: bool = False


class RegisterIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: str = Field(max_length=150)
    password: str = Field(max_length=128)
    is_host: bool = False

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        v = v.strip().lower()
        if not _EMAIL.match(v):
            raise ValueError("Enter a valid email address")
        return v

    @field_validator("name")
    @classmethod
    def _name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Name is required")
        return v


class LoginIn(BaseModel):
    email: str = Field(max_length=150)
    password: str = Field(max_length=128)
    otp: str | None = None


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ChangePasswordIn(BaseModel):
    current_password: str
    new_password: str = Field(max_length=128)


class ForgotPasswordIn(BaseModel):
    email: str


class ResetPasswordIn(BaseModel):
    token: str
    new_password: str = Field(max_length=128)


class VerifyEmailIn(BaseModel):
    token: str


class MessageOut(BaseModel):
    message: str
    dev_token: str | None = None
    access_token: str | None = None   # only set by change-password (the old token stops working)


class TotpSetupOut(BaseModel):
    secret: str
    otpauth_uri: str


class TotpCodeIn(BaseModel):
    code: str


class TotpDisableIn(BaseModel):
    password: str
    code: str


class ProfileUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    bio: str | None = Field(default=None, max_length=1000)
    phone: str | None = Field(default=None, max_length=30)
    languages: str | None = Field(default=None, max_length=120)
    avatar_url: str | None = None

    @field_validator("avatar_url")
    @classmethod
    def _avatar(cls, v):
        return _http_url(v) if v else v


class ProfileStats(BaseModel):
    listing_count: int = 0
    reviews_received: int = 0
    rating: float | None = None
    response_rate: float | None = None
    trips_completed: int = 0


class PublicProfile(BaseModel):
    """What anyone may see about a user (no email / phone)."""
    id: int
    name: str
    avatar_url: str
    bio: str
    languages: str
    is_host: bool
    is_superhost: bool
    email_verified: bool
    joined_at: UtcDatetime
    stats: ProfileStats
    listings: list["ListingCard"] = []
    reviews_as_guest: list["ReviewOut"] = []   # reviews hosts wrote about this user


# ===================================================================== amenities / images
class AmenityOut(ORM):
    id: int
    name: str
    icon: str


class ImageOut(ORM):
    id: int
    url: str
    position: int
    caption: str = ""


class SleepingRoom(BaseModel):
    room: str = Field(max_length=60)
    beds: str = Field(max_length=80)


# ===================================================================== listings
class ListingCard(ORM):
    id: int
    title: str
    city: str
    neighbourhood: str = ""
    state: str
    country: str
    property_type: str
    room_type: str = "entire_home"
    category: str
    status: str = "published"
    price_per_night: int
    max_guests: int
    bedrooms: int
    image_urls: list[str]
    rating: float | None
    review_count: int
    is_superhost: bool
    is_guest_favourite: bool = False
    self_check_in: bool = False
    cancellation_policy: str = "flexible"
    host_name: str
    is_wishlisted: bool = False
    latitude: float
    longitude: float
    # only set when the search includes dates
    nights: int | None = None
    total_price: int | None = None


class ListingPage(BaseModel):
    items: list[ListingCard]
    total: int
    page: int
    page_size: int
    has_more: bool


class ReviewCategories(BaseModel):
    cleanliness: int | None = Field(default=None, ge=1, le=5)
    accuracy: int | None = Field(default=None, ge=1, le=5)
    checkin: int | None = Field(default=None, ge=1, le=5)
    communication: int | None = Field(default=None, ge=1, le=5)
    location: int | None = Field(default=None, ge=1, le=5)
    value: int | None = Field(default=None, ge=1, le=5)


class ReviewOut(BaseModel):
    id: int
    author_role: str
    rating: int
    comment: str
    created_at: UtcDatetime
    user: HostOut
    categories: ReviewCategories = ReviewCategories()
    host_reply: str = ""
    host_reply_at: UtcDatetime | None = None
    listing_id: int | None = None
    listing_title: str | None = None
    private_feedback: str | None = None   # only populated for the host / author


class ReviewPage(BaseModel):
    items: list[ReviewOut]
    total: int
    page: int
    page_size: int
    has_more: bool


class ListingDetail(ORM):
    id: int
    status: str = "published"
    title: str
    description: str
    property_type: str
    room_type: str = "entire_home"
    category: str
    city: str
    neighbourhood: str = ""
    state: str
    country: str
    latitude: float
    longitude: float
    price_per_night: int
    weekend_price: int | None = None
    cleaning_fee: int
    weekly_discount_pct: int = 0
    monthly_discount_pct: int = 0
    extra_guest_fee: int = 0
    extra_guest_after: int | None = None
    pet_fee: int = 0
    max_guests: int
    bedrooms: int
    beds: int
    bathrooms: int
    sleeping_arrangements: list[SleepingRoom] = []
    house_rules: str = ""
    safety_notes: str = ""
    check_in_time: str = "15:00"
    check_out_time: str = "11:00"
    pets_allowed: bool = False
    smoking_allowed: bool = False
    events_allowed: bool = False
    self_check_in: bool = False
    cancellation_policy: str = "flexible"
    min_nights: int = 1
    max_nights: int = 90
    advance_notice_days: int = 0
    images: list[ImageOut]
    amenities: list[AmenityOut]
    host: HostOut
    # computed in the router, not read from the ORM object
    rating: float | None = None
    review_count: int = 0
    rating_breakdown: dict[int, int] = {}
    category_ratings: dict[str, float | None] = {}
    is_guest_favourite: bool = False
    # first page only; use /reviews for the rest. The alias keeps the ORM relationship (raw rows) out of validation.
    reviews: list[ReviewOut] = Field(default_factory=list, validation_alias="__first_page__")
    is_wishlisted: bool = False


class ListingIn(BaseModel):
    title: str = Field(min_length=3, max_length=150)
    description: str = Field(min_length=10, max_length=5000)
    property_type: Literal[tuple(config.PROPERTY_TYPES)]  # type: ignore[valid-type]
    room_type: Literal[tuple(config.ROOM_TYPES)] = "entire_home"  # type: ignore[valid-type]
    category: Literal[tuple(config.CATEGORIES)]  # type: ignore[valid-type]
    city: str = Field(min_length=1, max_length=80)
    neighbourhood: str = Field(default="", max_length=80)
    state: str = Field(default="", max_length=80)
    country: str = Field(default="India", max_length=80)
    latitude: float = Field(default=0.0, ge=-90, le=90)
    longitude: float = Field(default=0.0, ge=-180, le=180)

    price_per_night: int = Field(gt=0, le=1_000_000)
    weekend_price: int | None = Field(default=None, gt=0, le=1_000_000)
    cleaning_fee: int = Field(ge=0, le=100_000, default=0)
    weekly_discount_pct: int = Field(default=0, ge=0, le=60)
    monthly_discount_pct: int = Field(default=0, ge=0, le=80)
    extra_guest_fee: int = Field(default=0, ge=0, le=100_000)
    extra_guest_after: int | None = Field(default=None, ge=1, le=32)
    pet_fee: int = Field(default=0, ge=0, le=100_000)

    max_guests: int = Field(gt=0, le=32, default=2)
    bedrooms: int = Field(ge=0, le=32, default=1)
    beds: int = Field(ge=1, le=64, default=1)
    bathrooms: int = Field(ge=1, le=32, default=1)
    sleeping_arrangements: list[SleepingRoom] = Field(default=[], max_length=32)

    house_rules: str = Field(default="", max_length=3000)
    safety_notes: str = Field(default="", max_length=2000)
    check_in_time: str = "15:00"
    check_out_time: str = "11:00"
    pets_allowed: bool = False
    smoking_allowed: bool = False
    events_allowed: bool = False
    self_check_in: bool = False
    cancellation_policy: Literal[tuple(config.CANCELLATION_POLICIES)] = "flexible"  # type: ignore[valid-type]
    min_nights: int = Field(default=1, ge=1, le=365)
    max_nights: int = Field(default=90, ge=1, le=365)
    advance_notice_days: int = Field(default=0, ge=0, le=60)

    image_urls: list[str] = Field(min_length=1, max_length=20)
    image_captions: list[str] = Field(default=[], max_length=20)
    amenity_ids: list[int] = Field(default=[], max_length=60)

    @field_validator("image_urls")
    @classmethod
    def _urls(cls, v):
        return [_http_url(u) for u in v]

    @field_validator("check_in_time", "check_out_time")
    @classmethod
    def _times(cls, v):
        if not _TIME.match(v):
            raise ValueError("Use HH:MM (24-hour)")
        return v

    @model_validator(mode="after")
    def _consistency(self):
        if self.max_nights < self.min_nights:
            raise ValueError("Maximum nights can't be less than minimum nights")
        if self.extra_guest_after is not None and self.extra_guest_after > self.max_guests:
            raise ValueError("Guests included in the price can't exceed the maximum guests")
        return self


class ListingStatusIn(BaseModel):
    status: Literal["published", "unlisted"]


class AvailabilityOut(BaseModel):
    listing_id: int
    booked: list["BookedRange"]
    min_nights: int = 1
    max_nights: int = 90
    advance_notice_days: int = 0


class BookedRange(BaseModel):
    check_in: date
    check_out: date


class QuoteOut(BaseModel):
    nights: int
    price_per_night: int           # base nightly rate
    subtotal: int                  # sum of nightly prices (weekend / custom prices applied)
    discount: int = 0
    discount_label: str = ""
    cleaning_fee: int
    extra_guest_fee: int = 0
    pet_fee: int = 0
    service_fee: int
    total: int


# ===================================================================== bookings
class BookingIn(BaseModel):
    listing_id: int
    check_in: date
    check_out: date
    guests: int = Field(ge=1)           # adults + children
    infants: int = Field(default=0, ge=0, le=10)
    pets: int = Field(default=0, ge=0, le=5)

    @model_validator(mode="after")
    def _dates(self):
        if self.check_out <= self.check_in:
            raise ValueError("Check-out must be after check-in")
        return self


class BookingListingBrief(ORM):
    id: int
    title: str
    city: str
    country: str
    image_urls: list[str]


class BookingOut(ORM):
    id: int
    listing_id: int
    guest_id: int
    check_in: date
    check_out: date
    guests: int
    infants: int = 0
    pets: int = 0
    nights: int
    subtotal: int
    discount: int = 0
    cleaning_fee: int
    extra_fees: int = 0
    service_fee: int
    total: int
    status: str
    confirmation_code: str
    created_at: UtcDatetime
    listing: BookingListingBrief
    guest_name: str | None = None
    has_review: bool = False         # the guest has reviewed this stay
    has_host_review: bool = False    # the host has reviewed the guest
    review_deadline: date | None = None   # last day either side can review


# ===================================================================== reviews
class ReviewIn(BaseModel):
    booking_id: int
    rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=3, max_length=3000)
    categories: ReviewCategories = ReviewCategories()
    private_feedback: str = Field(default="", max_length=2000)


class ReplyIn(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


class PendingReview(BaseModel):
    booking_id: int
    role: Literal["guest", "host"]
    listing_id: int
    listing_title: str
    other_party_name: str
    check_out: date
    deadline: date


# ===================================================================== wishlists
class WishlistSummary(BaseModel):
    id: int
    name: str
    count: int
    cover_image: str | None = None
    shared: bool = False
    share_token: str | None = None
    has_listing: bool = False   # only meaningful when ?listing_id= is passed


class WishlistDetail(BaseModel):
    id: int
    name: str
    shared: bool
    share_token: str | None = None
    owner_name: str | None = None
    items: list[ListingCard]


class WishlistIn(BaseModel):
    name: str = Field(min_length=1, max_length=60)


class SharedIn(BaseModel):
    shared: bool


# ===================================================================== messaging / notifications
class MessageIn(BaseModel):
    body: str = Field(min_length=1, max_length=2000)

    @field_validator("body")
    @classmethod
    def _strip(cls, v):
        v = v.strip()
        if not v:
            raise ValueError("Message can't be empty")
        return v


class StartConversationIn(MessageIn):
    listing_id: int


class ChatMessage(BaseModel):
    id: int
    sender_id: int
    body: str
    created_at: UtcDatetime
    read: bool


class ChatPartner(BaseModel):
    id: int
    name: str
    avatar_url: str
    is_superhost: bool = False


class ConversationOut(BaseModel):
    id: int
    listing_id: int
    listing_title: str
    listing_image: str | None = None
    partner: ChatPartner
    my_role: Literal["guest", "host"]
    last_message: ChatMessage | None = None
    unread_count: int = 0
    last_message_at: UtcDatetime


class ConversationDetail(ConversationOut):
    messages: list[ChatMessage]


class NotificationOut(ORM):
    id: int
    kind: str
    title: str
    body: str
    link: str
    read: bool
    created_at: UtcDatetime


class NotificationPage(BaseModel):
    items: list[NotificationOut]
    unread: int


# ===================================================================== host tools
class HostStats(BaseModel):
    total_listings: int
    total_bookings: int
    upcoming_bookings: int
    total_earnings: int


class CalendarDayOut(BaseModel):
    date: date
    status: Literal["available", "booked", "blocked", "past"]
    price: int                 # effective nightly price for that date
    custom_price: bool = False
    booking_id: int | None = None
    guest_name: str | None = None


class CalendarOut(BaseModel):
    listing_id: int
    month: str                 # YYYY-MM
    base_price: int
    days: list[CalendarDayOut]
    ical_export_url: str


class CalendarUpdate(BaseModel):
    start_date: date
    end_date: date             # inclusive
    action: Literal["block", "unblock", "set_price", "clear_price"]
    price: int | None = Field(default=None, gt=0, le=1_000_000)

    @model_validator(mode="after")
    def _check(self):
        if self.end_date < self.start_date:
            raise ValueError("End date can't be before start date")
        if (self.end_date - self.start_date).days > 366:
            raise ValueError("Range is too long (max 1 year at a time)")
        if self.action == "set_price" and self.price is None:
            raise ValueError("price is required for set_price")
        return self


class CalendarUpdateOut(BaseModel):
    updated: int
    skipped_booked: int = 0


class IcsImportIn(BaseModel):
    ics: str = Field(max_length=500_000)


class EarningsMonth(BaseModel):
    month: str
    bookings: int
    nights: int
    gross: int          # subtotal before discounts
    discounts: int
    cleaning_fees: int
    extra_fees: int
    net: int            # what the host earns (gross - discounts + cleaning + extras)


class Payout(BaseModel):
    booking_id: int
    listing_title: str
    guest_name: str
    check_in: date
    payout_date: date   # 24h after check-in
    amount: int
    status: Literal["scheduled", "paid"]


class EarningsOut(BaseModel):
    year: int
    months: list[EarningsMonth]
    payouts: list[Payout]
    total_net: int


class SuperhostCriterion(BaseModel):
    key: str
    label: str
    value: float | None
    target: float
    met: bool


class SuperhostStatus(BaseModel):
    is_superhost: bool
    evaluated_at: UtcDatetime | None
    criteria: list[SuperhostCriterion]


class UploadOut(BaseModel):
    url: str


# ===================================================================== reports / admin
class ReportIn(BaseModel):
    kind: Literal["listing", "user", "support"]
    target_id: int | None = None
    reason: str = Field(min_length=2, max_length=60)
    details: str = Field(default="", max_length=3000)

    @model_validator(mode="after")
    def _target(self):
        if self.kind != "support" and self.target_id is None:
            raise ValueError("target_id is required")
        return self


class ReportOut(ORM):
    id: int
    kind: str
    target_id: int | None
    reason: str
    details: str
    status: str
    resolution_note: str
    created_at: UtcDatetime
    reporter_name: str | None = None
    target_label: str | None = None


class ReportResolve(BaseModel):
    action: Literal["dismiss", "resolve", "unlist_listing", "suspend_user"]
    note: str = Field(default="", max_length=1000)


class AdminOverview(BaseModel):
    users: int
    hosts: int
    listings: int
    bookings: int
    open_reports: int


class AdminUserOut(ORM):
    id: int
    name: str
    email: str
    is_host: bool
    is_admin: bool
    is_suspended: bool
    joined_at: UtcDatetime


class SuspendIn(BaseModel):
    suspended: bool


class RatesOut(BaseModel):
    base: str = "INR"
    rates: dict[str, float]
    source: Literal["live", "fallback"]
    updated_at: UtcDatetime


PublicProfile.model_rebuild()
AvailabilityOut.model_rebuild()
