"""Host experience: dashboard, listing CRUD, calendar (block / price / iCal), earnings, uploads, Superhost."""
import csv
import io
import re
from datetime import date, timedelta

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from .. import config, ical, models, reviewing, schemas, services, storage
from ..database import get_db

router = APIRouter(prefix="/api/host", tags=["host"])

SCALAR_FIELDS = (
    "title", "description", "property_type", "room_type", "category", "city", "neighbourhood", "state",
    "country", "latitude", "longitude", "price_per_night", "weekend_price", "cleaning_fee",
    "weekly_discount_pct", "monthly_discount_pct", "extra_guest_fee", "extra_guest_after", "pet_fee",
    "max_guests", "bedrooms", "beds", "bathrooms", "house_rules", "safety_notes", "check_in_time",
    "check_out_time", "pets_allowed", "smoking_allowed", "events_allowed", "self_check_in",
    "cancellation_policy", "min_nights", "max_nights", "advance_notice_days",
)


def _own_listing(db: Session, listing_id: int, host: models.User) -> models.Listing:
    l = db.get(models.Listing, listing_id)
    if not l:
        raise HTTPException(404, "Listing not found")
    if l.host_id != host.id:
        # 404 (not 403) so the API doesn't reveal which listing ids exist to people who don't own them
        raise HTTPException(404, "Listing not found")
    return l


def _apply(db: Session, l: models.Listing, body: schemas.ListingIn):
    for f in SCALAR_FIELDS:
        setattr(l, f, getattr(body, f))
    l.sleeping_arrangements = [r.model_dump() for r in body.sleeping_arrangements]
    l.amenities = list(db.scalars(
        select(models.Amenity).where(models.Amenity.id.in_(body.amenity_ids))
    )) if body.amenity_ids else []
    l.images.clear()
    for pos, url in enumerate(body.image_urls):
        caption = body.image_captions[pos].strip()[:80] if pos < len(body.image_captions) else ""
        l.images.append(models.ListingImage(url=url, caption=caption, position=pos))


def _card(db: Session, l: models.Listing, host: models.User) -> schemas.ListingCard:
    return services.build_cards(db, [l], host)[0]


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
    earnings = db.scalar(select(func.coalesce(
        func.sum(sub.c.subtotal - sub.c.discount + sub.c.cleaning_fee + sub.c.extra_fees), 0)).select_from(sub))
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
def bookings_on_my_listings(
    limit: int = Query(200, ge=1, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    host: models.User = Depends(services.require_host),
):
    B = models.Booking
    rows = db.scalars(
        select(B).join(models.Listing).where(models.Listing.host_id == host.id)
        .order_by(B.check_in.desc(), B.id.desc()).offset(offset).limit(limit)
        .options(selectinload(B.listing).selectinload(models.Listing.images),
                 selectinload(B.guest), selectinload(B.reviews))
    ).all()
    return [services.booking_out(b) for b in rows]


@router.get("/listings/{listing_id}", response_model=schemas.ListingIn)
def get_for_edit(listing_id: int, db: Session = Depends(get_db), host: models.User = Depends(services.require_host)):
    l = _own_listing(db, listing_id, host)
    data = {f: getattr(l, f) for f in SCALAR_FIELDS}
    data.update(
        sleeping_arrangements=l.sleeping_arrangements or [],
        image_urls=[i.url for i in l.images],
        image_captions=[i.caption for i in l.images],
        amenity_ids=[a.id for a in l.amenities],
    )
    return schemas.ListingIn.model_validate(data)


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
    return _card(db, l, host)


@router.patch("/listings/{listing_id}/status", response_model=schemas.ListingCard)
def set_status(listing_id: int, body: schemas.ListingStatusIn, db: Session = Depends(get_db),
               host: models.User = Depends(services.require_host)):
    """Pause (unlist) or re-publish a listing. Existing bookings are untouched."""
    l = _own_listing(db, listing_id, host)
    l.status = body.status
    db.commit()
    return _card(db, l, host)


@router.delete("/listings/{listing_id}", status_code=204)
def delete_listing(listing_id: int, db: Session = Depends(get_db),
                   host: models.User = Depends(services.require_host)):
    l = _own_listing(db, listing_id, host)
    # Bookings and reviews belong to guests too (trip history, receipts) and feed the host's earnings, so a
    # listing with ANY booking can't be hard-deleted - it can be paused (unlisted) instead.
    has_history = db.scalar(select(func.count()).select_from(models.Booking).where(
        models.Booking.listing_id == l.id))
    if has_history:
        raise HTTPException(409, "This listing has booking history and can't be deleted. Pause it instead - "
                                 "it will disappear from search but guests keep their trips and reviews.")
    db.delete(l)
    db.commit()


# ---------------------------------------------------------------- calendar
def _month_bounds(month: str | None) -> tuple[date, date]:
    if month:
        m = re.fullmatch(r"(\d{4})-(\d{2})", month)
        if not m or not 1 <= int(m[2]) <= 12:
            raise HTTPException(422, "month must look like 2026-03")
        first = date(int(m[1]), int(m[2]), 1)
    else:
        first = date.today().replace(day=1)
    nxt = (first.replace(day=28) + timedelta(days=4)).replace(day=1)
    return first, nxt


def _ical_url(l: models.Listing) -> str:
    return f"{config.PUBLIC_BASE_URL}/api/listings/{l.id}/calendar.ics?token={l.ical_token}"


@router.get("/listings/{listing_id}/calendar", response_model=schemas.CalendarOut)
def get_calendar(listing_id: int, month: str | None = Query(None), db: Session = Depends(get_db),
                 host: models.User = Depends(services.require_host)):
    l = _own_listing(db, listing_id, host)
    first, nxt = _month_bounds(month)
    B, C = models.Booking, models.CalendarDay
    bookings = db.scalars(select(B).where(B.listing_id == l.id, B.status == "confirmed",
                                          B.check_in < nxt, B.check_out > first).options(selectinload(B.guest))).all()
    by_day: dict[date, models.Booking] = {}
    for b in bookings:
        d = max(b.check_in, first)
        while d < min(b.check_out, nxt):
            by_day[d] = b
            d += timedelta(days=1)
    overrides = {c.day: c for c in db.scalars(select(C).where(C.listing_id == l.id, C.day >= first, C.day < nxt)).all()}

    today = date.today()
    days: list[schemas.CalendarDayOut] = []
    d = first
    while d < nxt:
        o = overrides.get(d)
        custom = bool(o and o.price)
        price = o.price if custom else services.nightly_price(l, d)
        b = by_day.get(d)
        status = "past" if d < today else "booked" if b else "blocked" if (o and o.blocked) else "available"
        days.append(schemas.CalendarDayOut(date=d, status=status, price=price, custom_price=custom,
                                           booking_id=b.id if b else None, guest_name=b.guest.name if b else None))
        d += timedelta(days=1)
    return schemas.CalendarOut(listing_id=l.id, month=first.strftime("%Y-%m"), base_price=l.price_per_night,
                               days=days, ical_export_url=_ical_url(l))


@router.put("/listings/{listing_id}/calendar", response_model=schemas.CalendarUpdateOut)
def update_calendar(listing_id: int, body: schemas.CalendarUpdate, db: Session = Depends(get_db),
                    host: models.User = Depends(services.require_host)):
    l = _own_listing(db, listing_id, host)
    today = date.today()
    start = max(body.start_date, today)
    if body.end_date < start:
        return schemas.CalendarUpdateOut(updated=0)
    return _apply_calendar(db, l, start, body.end_date, body.action, body.price)


def _apply_calendar(db: Session, l: models.Listing, start: date, end: date, action: str,
                    price: int | None) -> schemas.CalendarUpdateOut:
    C, B = models.CalendarDay, models.Booking
    existing = {c.day: c for c in db.scalars(select(C).where(C.listing_id == l.id, C.day >= start, C.day <= end)).all()}
    booked: set[date] = set()
    for b in db.scalars(select(B).where(B.listing_id == l.id, B.status == "confirmed",
                                        B.check_in <= end, B.check_out > start)).all():
        d = max(b.check_in, start)
        while d < min(b.check_out, end + timedelta(days=1)):
            booked.add(d)
            d += timedelta(days=1)

    updated = skipped = 0
    d = start
    while d <= end:
        row = existing.get(d)
        if action == "block":
            if d in booked:
                skipped += 1
            else:
                if not row:
                    row = C(listing_id=l.id, day=d)
                    db.add(row)
                row.blocked = True
                updated += 1
        elif action == "unblock":
            if row:
                row.blocked = False
                if row.price is None:
                    db.delete(row)
                updated += 1
        elif action == "set_price":
            if not row:
                row = C(listing_id=l.id, day=d)
                db.add(row)
            row.price = price
            updated += 1
        elif action == "clear_price" and row:
            row.price = None
            if not row.blocked:
                db.delete(row)
            updated += 1
        d += timedelta(days=1)
    db.commit()
    return schemas.CalendarUpdateOut(updated=updated, skipped_booked=skipped)


@router.post("/listings/{listing_id}/calendar/import", response_model=schemas.CalendarUpdateOut)
def import_calendar(listing_id: int, body: schemas.IcsImportIn, db: Session = Depends(get_db),
                    host: models.User = Depends(services.require_host)):
    """Block every night found in pasted .ics text (e.g. exported from another platform)."""
    l = _own_listing(db, listing_id, host)
    ranges = ical.parse_ics_ranges(body.ics)
    if not ranges:
        raise HTTPException(422, "No calendar events were found in that file")
    today = date.today()
    total = updated = skipped = 0
    for s, e in ranges:
        s = max(s, today)
        if e <= s:
            continue
        total += (e - s).days
        if total > 5000:
            raise HTTPException(422, "That calendar blocks too many nights (max 5000 per import)")
        res = _apply_calendar(db, l, s, e - timedelta(days=1), "block", None)
        updated += res.updated
        skipped += res.skipped_booked
    return schemas.CalendarUpdateOut(updated=updated, skipped_booked=skipped)


# ---------------------------------------------------------------- earnings
def _year_bookings(db: Session, host: models.User, year: int) -> list[models.Booking]:
    B = models.Booking
    return list(db.scalars(
        select(B).join(models.Listing).where(
            models.Listing.host_id == host.id, B.status == "confirmed",
            B.check_in >= date(year, 1, 1), B.check_in < date(year + 1, 1, 1))
        .order_by(B.check_in).options(selectinload(B.listing), selectinload(B.guest))).all())


def _net(b: models.Booking) -> int:
    return b.subtotal - b.discount + b.cleaning_fee + b.extra_fees


@router.get("/earnings", response_model=schemas.EarningsOut)
def earnings(year: int | None = Query(None, ge=2000, le=2100), db: Session = Depends(get_db),
             host: models.User = Depends(services.require_host)):
    year = year or date.today().year
    rows = _year_bookings(db, host, year)
    months: dict[str, schemas.EarningsMonth] = {}
    for m in range(1, 13):
        key = f"{year}-{m:02d}"
        months[key] = schemas.EarningsMonth(month=key, bookings=0, nights=0, gross=0, discounts=0,
                                            cleaning_fees=0, extra_fees=0, net=0)
    today = date.today()
    payouts = []
    for b in rows:
        m = months[b.check_in.strftime("%Y-%m")]
        m.bookings += 1
        m.nights += b.nights
        m.gross += b.subtotal
        m.discounts += b.discount
        m.cleaning_fees += b.cleaning_fee
        m.extra_fees += b.extra_fees
        m.net += _net(b)
        pay = b.check_in + timedelta(days=1)   # like Airbnb: paid ~24h after check-in
        payouts.append(schemas.Payout(booking_id=b.id, listing_title=b.listing.title, guest_name=b.guest.name,
                                      check_in=b.check_in, payout_date=pay, amount=_net(b),
                                      status="paid" if pay <= today else "scheduled"))
    return schemas.EarningsOut(year=year, months=list(months.values()), payouts=payouts,
                               total_net=sum(m.net for m in months.values()))


@router.get("/earnings.csv")
def earnings_csv(year: int | None = Query(None, ge=2000, le=2100), db: Session = Depends(get_db),
                 host: models.User = Depends(services.require_host)):
    year = year or date.today().year
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["booking_id", "confirmation_code", "listing", "guest", "check_in", "check_out", "nights",
                "subtotal", "discount", "cleaning_fee", "extra_fees", "net_earnings", "payout_date", "payout_status"])
    today = date.today()
    for b in _year_bookings(db, host, year):
        pay = b.check_in + timedelta(days=1)
        # prefix cells that start with = + - @ so spreadsheets don't treat guest-controlled text as formulas
        safe = lambda s: ("'" + s) if s and s[0] in "=+-@" else s  # noqa: E731
        w.writerow([b.id, b.confirmation_code, safe(b.listing.title), safe(b.guest.name), b.check_in, b.check_out,
                    b.nights, b.subtotal, b.discount, b.cleaning_fee, b.extra_fees, _net(b), pay,
                    "paid" if pay <= today else "scheduled"])
    return Response(buf.getvalue(), media_type="text/csv",
                    headers={"Content-Disposition": f'attachment; filename="stayly-earnings-{year}.csv"'})


# ---------------------------------------------------------------- reviews, Superhost, uploads
@router.get("/reviews", response_model=list[schemas.ReviewOut])
def my_reviews(db: Session = Depends(get_db), host: models.User = Depends(services.require_host)):
    """Public guest reviews of my listings, including private feedback and category scores."""
    R = models.Review
    q = (select(R).join(models.Listing, models.Listing.id == R.listing_id).where(models.Listing.host_id == host.id)
         .order_by(R.created_at.desc()).limit(100).options(selectinload(R.user), selectinload(R.listing)))
    rows = db.scalars(reviewing.public_guest_reviews(q)).all()
    return [services.review_out(r, with_private=True, with_listing=True) for r in rows]


@router.get("/superhost", response_model=schemas.SuperhostStatus)
def superhost(db: Session = Depends(get_db), host: models.User = Depends(services.require_host)):
    return schemas.SuperhostStatus(is_superhost=host.is_superhost, evaluated_at=host.superhost_evaluated_at,
                                   criteria=[schemas.SuperhostCriterion(**c) for c in reviewing.superhost_status(db, host)])


_MAGIC = ((b"\xff\xd8\xff", ".jpg"), (b"\x89PNG\r\n\x1a\n", ".png"))


def _image_ext(head: bytes) -> str | None:
    for magic, ext in _MAGIC:
        if head.startswith(magic):
            return ext
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return ".webp"
    return None


@router.post("/uploads", response_model=schemas.UploadOut, status_code=201)
def upload_image(file: UploadFile = File(...), host: models.User = Depends(services.require_host)):
    """Store a listing photo (JPEG / PNG / WebP, up to 5 MB) locally or in Cloudinary."""
    data = file.file.read(config.MAX_UPLOAD_BYTES + 1)
    if len(data) > config.MAX_UPLOAD_BYTES:
        raise HTTPException(413, "Image is too large (max 5 MB)")
    ext = _image_ext(data[:16])   # trust the bytes, not the filename or Content-Type header
    if not ext:
        raise HTTPException(415, "Only JPEG, PNG or WebP images are allowed")
    try:
        url = storage.store_image(data, ext)
    except storage.StorageError as e:
        raise HTTPException(502, str(e)) from e
    return schemas.UploadOut(url=url)
