# Stayly — an Airbnb-style stays marketplace

A full-stack marketplace where guests browse, search, filter and book stays, and hosts create and manage listings.
Built for the *SDE Fullstack assignment* (Airbnb web app clone).

| Layer | Tech |
|---|---|
| Frontend | Next.js 14 (App Router) · TypeScript · Tailwind CSS · lucide-react · date-fns |
| Backend | Python · FastAPI · SQLAlchemy 2 · Pydantic v2 |
| Database | SQLite (auto-created and seeded on first start) |
| Tests | pytest (11 API tests: search, booking/overlap rules, host CRUD, permissions, reviews) |

> **Branding note:** the product is called *Stayly* and uses an original logo. The layout, interaction patterns and
> colour palette follow the Airbnb experience, but no Airbnb trademarks, logos or assets are used.
> Listing photos are seeded placeholder images (`picsum.photos`) and can be swapped for real photography.

---

## Quick start

**Prerequisites:** Python 3.11+, Node 18+.

```bash
# 1) Backend  (http://localhost:8000, docs at /docs)
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# 2) Frontend (http://localhost:3000)
cd frontend
cp .env.example .env.local        # NEXT_PUBLIC_API_URL=http://localhost:8000
npm install
npm run dev
```

The database file is created and seeded automatically on first start (40 listings, 6 users, ~150 bookings, reviews).
Delete `backend/airbnb.db` to reset. Run the tests with `cd backend && pytest`.

### Demo accounts (mocked auth)
Click the profile menu → **Log in** and pick an account. There are no passwords.

| Account | Role |
|---|---|
| Aarav Mehta, Priya Sharma | Superhosts |
| Rohan Kapoor, Ananya Iyer | Hosts |
| **Demo Guest** | Guest with one past + one upcoming trip (try *Leave a review*) |
| Kabir Singh | Guest |

---

## Feature checklist (mapped to the assignment)

| Requirement | Where |
|---|---|
| Home grid: photo, title, location, price/night, rating | `ListingCard`, `ListingGrid` |
| Search bar: location + date range + guests | `SearchBar` (autocomplete, calendar, guest stepper) |
| Category row + filters (price, type, amenities, bedrooms, sort) | `CategoryBar`, `FilterModal` |
| Infinite scroll pagination | `ListingGrid` (IntersectionObserver, 12/page) |
| Listing detail: gallery, description, amenities, host, reviews | `app/listings/[id]`, `Gallery`, `Reviews` |
| Availability calendar / date-range picker | `DateRangePicker` (booked nights struck through) |
| Price breakdown (nightly × nights + fees) | `BookingCard`, server-side `quote()` |
| Booking with validation (no overlap / past / over capacity) | `POST /api/bookings` |
| Mocked checkout + confirmation | `app/checkout/[id]`, `app/trips/[id]` |
| My Trips (upcoming / past / cancelled) | `app/trips` |
| Bookings persist and block dates | SQLite + availability query |
| Host CRUD + dashboard (stats, listings, bookings) | `app/host`, `ListingForm`, `/api/host/*` |
| Toasts, modals, wishlist | `Toaster`, `Modal`, `/api/wishlist` |
| Guest vs host | `users.is_host`, `require_host` dependency |
| Placeholders: messages, experiences, help/ID verification | "Coming soon" pages |
| **Bonus:** reviews after a stay, Superhost badges + rating aggregation, map, responsive layout | included |

---

## Architecture

```
frontend/ (Next.js, client components)          backend/ (FastAPI)
  src/app/*        routes/pages                   app/main.py        app + CORS + startup seed
  src/components/* reusable UI                    app/routers/*      HTTP layer (thin)
  src/context/     user + toasts + wishlist       app/services.py    pricing, overlap check, serializers
  src/lib/api.ts   typed fetch client  ───────►   app/schemas.py     Pydantic request/response models
                                                  app/models.py      SQLAlchemy models  ──► SQLite
                                                  app/seed.py        deterministic sample data
```

Design decisions worth knowing:

- **URL is the source of truth for search.** Filters, dates and guests live in the query string, so results are shareable and survive refresh.
- **Pricing is computed once, on the server** (`services.quote`). The booking card, checkout and the stored booking all use it, so displayed and charged totals can't drift.
- **Overlap rule:** stays are half-open intervals `[check_in, check_out)`. A new check-in on another guest's check-out day is allowed (same-day turnover). Cancelled bookings no longer block dates.
- **Mocked auth:** the client sends an `X-User-Id` header chosen from the demo accounts. Authorization (guest vs host, listing ownership) is still enforced server-side.
- **Search excludes unavailable listings** when a date range is supplied.

### Database schema

```
users(id, name, email*, avatar_url, bio, is_host, is_superhost, joined_at)
amenities(id, name*, icon)
listings(id, host_id→users, title, description, property_type, category, city, state, country,
         latitude, longitude, price_per_night, cleaning_fee, max_guests, bedrooms, beds, bathrooms, created_at)
listing_images(id, listing_id→listings, url, position)
listing_amenities(listing_id→listings, amenity_id→amenities)            -- many-to-many
bookings(id, listing_id→listings, guest_id→users, check_in, check_out, guests, nights,
         subtotal, cleaning_fee, service_fee, total, status, confirmation_code*, created_at)
reviews(id, listing_id→listings, user_id→users, booking_id→bookings*, rating 1-5, comment, created_at)
wishlist_items(id, user_id→users, listing_id→listings)  UNIQUE(user_id, listing_id)
```
`*` = unique. Constraints: `price_per_night > 0`, `max_guests > 0`, `check_out > check_in`, `rating BETWEEN 1 AND 5`,
one review per booking. Indexes on `listings(city, category, price_per_night)` and `bookings(listing_id, check_in, check_out)`.
Foreign keys are enforced (`PRAGMA foreign_keys=ON`) with `ON DELETE CASCADE` where appropriate.
Ratings are aggregated from `reviews` at query time rather than denormalised, so they can never go stale.

### API overview

Interactive docs: `http://localhost:8000/docs`. Authenticated routes need the `X-User-Id` header.

| Method & path | Purpose |
|---|---|
| `GET /api/listings` | Search/filter/sort/paginate (`location, category, property_types, amenity_ids, min_price, max_price, guests, bedrooms, check_in, check_out, sort, page, page_size`) |
| `GET /api/listings/{id}` | Detail incl. images, amenities, host, reviews, rating breakdown |
| `GET /api/listings/{id}/availability` | Booked date ranges |
| `GET /api/listings/{id}/quote` | Price breakdown for a date range |
| `GET /api/listings/meta/filters` · `/meta/locations` | Filter modal data · search autocomplete |
| `POST /api/bookings` | Create booking (401 / 404 / 409 overlap / 422 validation) |
| `GET /api/bookings/mine` · `GET /api/bookings/{id}` · `POST /api/bookings/{id}/cancel` | My Trips |
| `GET/POST/DELETE /api/wishlist[/{listing_id}]` | Favourites |
| `POST /api/reviews` | Review a completed stay (once per booking) |
| `GET /api/host/stats` · `/listings` · `/bookings` | Host dashboard (host only) |
| `POST/PUT/DELETE /api/host/listings[/{id}]` | Listing CRUD (owner only; delete blocked if upcoming bookings) |
| `GET /api/users` · `/api/users/me` | Demo accounts (mocked auth) |

---

## Deployment

1. **Backend → Render:** push the repo, create a *Blueprint* from `render.yaml` (or a Web Service with root `backend`,
   build `pip install -r requirements.txt`, start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`).
   Set `CORS_ORIGINS` to your Vercel URL.
2. **Frontend → Vercel:** import the repo, set **Root Directory = `frontend`**, add env var
   `NEXT_PUBLIC_API_URL=https://<your-render-service>.onrender.com`, deploy.

On Render's free plan the disk is ephemeral: SQLite is re-created and re-seeded after each restart, so bookings made on the
demo are lost then (the free service also sleeps after inactivity, so the first request can take ~30s).
Attach a persistent disk and set `DATABASE_URL=sqlite:////var/data/airbnb.db` to avoid that.

## Assumptions & scope

- Payments, messaging, identity verification and live pricing pins are placeholders/mocked, as permitted.
- Currency is INR. Service fee is 14% of the nightly subtotal; taxes are not modelled.
- Photos are URL-based (no upload). The map is an OpenStreetMap embed (no API key).
- Guests count is a single number (no adults/children/infants split).
- Dark mode is not implemented.
