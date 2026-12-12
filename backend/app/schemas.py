"""Pydantic request / response schemas."""
from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, Field, model_validator


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class UserOut(ORM):
    id: int
    name: str
    email: str
    avatar_url: str
    bio: str
    is_host: bool
    is_superhost: bool
    joined_at: datetime


class UserCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: str = Field(min_length=3, max_length=150)
    is_host: bool = False
    avatar_url: str | None = None


class HostOut(ORM):
    id: int
    name: str
    avatar_url: str
    bio: str
    is_superhost: bool
    joined_at: datetime


class AmenityOut(ORM):
    id: int
    name: str
    icon: str


class ImageOut(ORM):
    id: int
    url: str
    position: int


class ListingCard(ORM):
    id: int
    title: str
    city: str
    state: str
    country: str
    property_type: str
    category: str
    price_per_night: int
    max_guests: int
    bedrooms: int
    image_urls: list[str]
    rating: float | None
    review_count: int
    is_superhost: bool
    host_name: str
    is_wishlisted: bool = False
    latitude: float
    longitude: float


class ListingPage(BaseModel):
    items: list[ListingCard]
    total: int
    page: int
    page_size: int
    has_more: bool


class ReviewOut(ORM):
    id: int
    rating: int
    comment: str
    created_at: datetime
    user: HostOut


class ListingDetail(ORM):
    id: int
    title: str
    description: str
    property_type: str
    category: str
    city: str
    state: str
    country: str
    latitude: float
    longitude: float
    price_per_night: int
    cleaning_fee: int
    max_guests: int
    bedrooms: int
    beds: int
    bathrooms: int
    images: list[ImageOut]
    amenities: list[AmenityOut]
    host: HostOut
    # computed in the router, not read from the ORM object
    rating: float | None = None
    review_count: int = 0
    rating_breakdown: dict[int, int] = {}
    reviews: list[ReviewOut] = []
    is_wishlisted: bool = False


class ListingIn(BaseModel):
    title: str = Field(min_length=3, max_length=150)
    description: str = Field(min_length=10)
    property_type: str
    category: str
    city: str
    state: str = ""
    country: str = "India"
    latitude: float = 0.0
    longitude: float = 0.0
    price_per_night: int = Field(gt=0)
    cleaning_fee: int = Field(ge=0, default=0)
    max_guests: int = Field(gt=0, default=2)
    bedrooms: int = Field(ge=0, default=1)
    beds: int = Field(ge=1, default=1)
    bathrooms: int = Field(ge=1, default=1)
    image_urls: list[str] = Field(min_length=1)
    amenity_ids: list[int] = []


class BookedRange(BaseModel):
    check_in: date
    check_out: date


class AvailabilityOut(BaseModel):
    listing_id: int
    booked: list[BookedRange]


class QuoteOut(BaseModel):
    nights: int
    price_per_night: int
    subtotal: int
    cleaning_fee: int
    service_fee: int
    total: int


class BookingIn(BaseModel):
    listing_id: int
    check_in: date
    check_out: date
    guests: int = Field(ge=1)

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
    nights: int
    subtotal: int
    cleaning_fee: int
    service_fee: int
    total: int
    status: str
    confirmation_code: str
    created_at: datetime
    listing: BookingListingBrief
    guest_name: str | None = None
    has_review: bool = False


class ReviewIn(BaseModel):
    booking_id: int
    rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=3)


class Amenities(BaseModel):
    items: list[AmenityOut]


class HostStats(BaseModel):
    total_listings: int
    total_bookings: int
    upcoming_bookings: int
    total_earnings: int
