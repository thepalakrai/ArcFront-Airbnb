# Stayly — an Airbnb-style stays marketplace

A full-stack marketplace where guests search, filter and book stays, and hosts list and manage their properties.
Built as a college internship project: **Next.js 14 + FastAPI + SQLite**, with real authentication, double-blind
reviews, host tooling, messaging and an admin console.

| Layer | Tech |
|---|---|
| Frontend | Next.js 14 (App Router) · TypeScript · Tailwind CSS · lucide-react · date-fns · Leaflet (OpenStreetMap) |
| Backend | Python · FastAPI · SQLAlchemy 2 · Pydantic v2 · PyJWT |
| Database | SQLite (auto-created and seeded on first start) |
| Tests | pytest — 51 API tests (auth, 2FA, search, pricing rules, calendar, double-blind reviews, messaging, admin, concurrency, DB-level double-booking guard, token revocation, cloud upload) · Vitest unit tests for the frontend helpers · ESLint (`next lint`) + `tsc` |

> **Branding note:** *Stayly* uses an original logo. The layout and interaction patterns follow the Airbnb experience,
> but no Airbnb trademarks, logos or assets are used. Photos are seeded Unsplash placeholders.

> **Not a payment system.** There is **no real payment processing**. Checkout has a *simulated* card step (use the test
> card `4242 4242 4242 4242`): the details are validated in the browser only, never sent or stored, and nothing is charged.
> Payouts are simulated too. See [Out of scope](#out-of-scope-and-known-limitations).

---

## Quick start

**Prerequisites:** Python 3.11+, Node 18+.

```bash
# 1) Backend  (http://localhost:8000, docs at /docs)
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                   # optional: the backend loads backend/.env itself (real env vars win)
uvicorn app.main:app --reload --port 8000

# 2) Frontend (http://localhost:3000)
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

The database is created and seeded on first start (~65 listings with counts that vary by place, 7 users, bookings, reviews, a demo conversation).
Run the tests with `cd backend && pytest` and, for the frontend, `cd frontend && npm test` (Vitest),
`npm run lint` and `npm run typecheck`.

> **Upgrading from the previous version?** The schema changed (passwords, new columns) and there are no migrations.
> **Delete `backend/airbnb.db`** and restart; the backend refuses to start with a clear message if it finds an old file.

### Demo accounts

Every seeded account uses the password **`Stayly@123`** (the login dialog has a "Use a demo account" shortcut).

| Account | Role |
|---|---|
| `guest@stayly.dev` — Demo Guest | Guest with an upcoming trip and a stay that just ended (try **Write a review**) and a saved conversation |
| `aarav@stayly.dev`, `priya@stayly.dev` | Hosts who *earn* Superhost from the data |
| `rohan@stayly.dev`, `ananya@stayly.dev` | Hosts (below the Superhost bar) |
| `kabir@stayly.dev` | Guest |
| `admin@stayly.dev` | Admin console at `/admin` |

---

## Features

### Accounts & trust
- Email + password sign-up/login (scrypt hashing, 7-day JWT bearer tokens), login rate limiting
- Forgot / reset password, change password, email verification (one-time hashed tokens)
- Optional **two-factor authentication** (TOTP, RFC 6238 — works with any authenticator app)
- Editable profile (bio, languages, phone, avatar) and a **public profile page** (`/users/[id]`: stats, listings, host reviews of the guest)
- In-app **notifications** (bell, unread badges, mark read) — the "email" channel is a notification plus a server log line
- Report a listing/user, contact support, and an **admin console** to resolve reports, suspend users, unlist listings

### Search & discovery
- Location autocomplete (cities **and neighbourhoods**), recent searches
- Airbnb-style **category strip** (driven by the listing data) plus a full filter modal: price, type of place, property type, bedrooms/beds/bathrooms, amenities, accessibility, Superhost, rating and sorting
- Dates with **flexible-date matching** (±1/2/3/7 days), guests split into adults / children / infants / **pets**
- Filters: price (with histogram), type of place, property type, bedrooms/beds/bathrooms, amenities, **accessibility features**, self check-in, free cancellation, Superhost, Guest favourite, host language, minimum rating
- Sorting (recommended, price, rating, newest) done in SQL so it is correct across pages
- **Map view** (Leaflet + OpenStreetMap) with price pins, hover highlighting and "search as I move the map"
- Total price shown on cards when dates are chosen
- **Named wishlists**, "save to list" picker, and **shareable read-only wishlist links**

### Listing page
- Photo tour with captions, sleeping arrangements, amenities, house rules, safety notes, check-in/out times, **cancellation policy**
- Guest favourite badge, Superhost card, six **category ratings** + rating histogram
- Reviews modal with search, sorting and paging; host replies
- Similar homes, message the host, report, share, save-to-list
- Server-rendered with `generateMetadata`, Open Graph tags and **JSON-LD** structured data

### Booking
- Server-side pricing: weekend prices, per-date custom prices, weekly/monthly discounts, extra-guest and pet fees, service fee
- **Welcome offer:** 10% off a guest's *first* booking (signed-in guests with no booking history, cancelled ones count), shown in the quote and checkout and promoted by a first-visit popup
- Stay rules enforced by the API: min/max nights, advance notice, capacity, pets, no past dates
- Double-booking is prevented (half-open `[check_in, check_out)` intervals, same-day turnover allowed, host-blocked dates count). A per-listing lock is only a fast path: the real guarantee is the **`booking_nights` table** (one row per booked night, primary key `(listing_id, night)`), so even two server processes sharing one database cannot confirm overlapping stays — the loser gets `409` (see the endpoint notes below).
- Checkout with a **simulated card step** (client-side validation, nothing sent or stored), then trips: upcoming / past / cancelled, itemised receipt, cancel, review prompts

### Reviews (double-blind, like the real thing)
- Guests *and* hosts review each other within **14 days** of check-out
- Both reviews are revealed **together** — or automatically once the window closes
- Six category ratings, a **private note to the host**, public host replies
- Superhost and Guest-favourite status are **computed from the data** (rating, completed stays, response rate; evaluated quarterly)

### Host tools
- Dashboard: overview, listings (pause/publish, edit, delete), bookings, earnings, reviews. A listing that has **ever had a booking cannot be deleted** (it would erase guests' trips and reviews) — pause it instead
- **7-step listing wizard** with real photo upload (type-sniffed, ≤5 MB), cover/ordering/captions, local draft autosave. Photos go to local disk by default, or to **Cloudinary** when configured (see Configuration)
- **Availability calendar**: block/unblock dates, per-date pricing, **iCal export** (secret URL) and iCal **import** (paste or upload)
- **Earnings report** by month with simulated payouts and **CSV export**
- Superhost progress card, "review your guest" prompts

### Messaging
- Guest ↔ host inbox with unread badges, polling every few seconds, quick replies for hosts

### Platform
- **Dark mode** — header toggle (and account menu), persisted locally and following the system preference on first visit
- **PWA manifest**, `sitemap.xml`, `robots.txt`
- Live currency conversion (frankfurter, cached 12 h, static fallback) — prices are always *charged* in INR
- UI translations for Hindi, Spanish and French (navigation, search, common labels); other languages in the picker fall back to English
- Accessible dialogs (focus trap, Escape), skeleton loaders, responsive layout

---

## Architecture

```
frontend/ (Next.js)                              backend/ (FastAPI)
  src/app/*         routes (listing page is        app/main.py        app, CORS, schema check, seed, /media
                    a server component)            app/routers/*      thin HTTP layer (auth, listings, bookings,
  src/components/*  UI (host/, admin/, messages/)                     reviews, wishlist, host, messages, admin ...)
  src/context/      session, toasts, hearts,       app/services.py    pricing, stay validation, overlap, serializers
                    theme, language, live rates    app/reviewing.py   double-blind visibility, ratings, Superhost
   src/lib/api.ts    typed client (bearer token) ─► app/security.py    scrypt, JWT, TOTP, rate limiter
   src/lib/types.ts  mirrors backend schemas        app/schemas.py     Pydantic models        app/ical.py  iCal in/out
                                                     app/storage.py     local / Cloudinary photo storage
  src/lib/i18n.ts   tiny dictionary i18n           app/models.py      SQLAlchemy models  ──► SQLite
```

Design decisions worth knowing:

- **The server is the source of truth for money and rules.** Pricing, stay rules, overlap and review visibility live in
  `services.py` / `reviewing.py`. The booking card, checkout and stored booking all use the same `quote()`.
- **Auth:** the client sends `Authorization: Bearer <jwt>`. Because it isn't a cookie, there is no CSRF surface and CORS
  runs with `allow_credentials=False`. The old spoofable `X-User-Id` header and the public user list were removed.
- **Reviews are public only if** `published_at` is set (both sides in) or the review window has closed — one SQL clause
  (`reviewing.public_clause`) used everywhere, so a hidden review can't leak through any endpoint.
- **Search is URL-driven**, so results are shareable. Filters, dates, guests and map bounds are applied in SQL.
- **iCal import takes pasted text, not a URL** — the server never fetches user-supplied URLs (no SSRF surface).

### Database schema (simplified)

```
users(id, name, email*, password_hash, avatar_url, bio, phone, languages, is_host, is_superhost, is_admin,
      is_suspended, email_verified, totp_secret, totp_enabled, superhost_evaluated_at, joined_at)
auth_tokens(id, user_id→users, kind[reset|verify], token_hash*, expires_at, used_at)
listings(id, host_id→users, status[published|unlisted], title, description, property_type, room_type, category,
         city, neighbourhood, state, country, latitude, longitude, price_per_night, weekend_price, cleaning_fee,
         weekly/monthly_discount_pct, extra_guest_fee/after, pet_fee, max_guests, bedrooms, beds, bathrooms,
         sleeping_arrangements(json), house_rules, safety_notes, check_in/out_time, pets/smoking/events_allowed,
         self_check_in, cancellation_policy, min/max_nights, advance_notice_days, ical_token, created_at)
listing_images(id, listing_id→listings, url, caption, position)      listing_amenities(listing_id, amenity_id)
calendar_days(listing_id→listings, date, blocked, price)             -- host blocks and per-date prices
bookings(id, listing_id, guest_id, check_in, check_out, guests, infants, pets, nights, subtotal, discount,
         cleaning_fee, extra_fees, service_fee, total, status, confirmation_code*, created_at)
booking_nights(listing_id→listings, night, booking_id→bookings)   PRIMARY KEY(listing_id, night)
                       -- one row per confirmed night: the database-level double-booking guard; freed on cancel
reviews(id, booking_id→bookings, author_role[guest|host], listing_id, user_id, rating, comment,
        6 category ratings, private_feedback, host_reply, published_at)   UNIQUE(booking_id, author_role)
wishlists(id, user_id, name, share_token*, shared)   wishlist_items(wishlist_id, listing_id)
conversations(id, listing_id, guest_id, host_id)     messages(id, conversation_id, sender_id, body, read)
notifications(id, user_id, kind, title, body, link, read)    reports(id, reporter_id, kind, target_id, reason, status)
```
`*` = unique. Ratings are aggregated from reviews at query time, so they can't go stale.

### API overview

Interactive docs at `http://localhost:8000/docs`. Authenticated routes need `Authorization: Bearer <token>`.

Conventions: list endpoints for bookings (`/bookings/mine`, `/host/bookings`) take `limit` (default 200, max 500) and
`offset`. A host touching someone else's listing gets **`404`**, not `403`, so listing ids can't be probed; unlisted
listings are `404` on every sub-endpoint (reviews, similar, availability) for everyone but the host, admins and past guests.

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register · login · forgot-password · reset-password · verify-email · resend-verification · change-password`, `GET /api/auth/me`, `POST /api/auth/2fa/setup · enable · disable` |
| Users | `GET/PUT /api/users/me`, `POST /api/users/me/become-host`, `GET /api/users/{id}` (public profile) |
| Listings | `GET /api/listings` (search), `/{id}`, `/{id}/reviews`, `/{id}/similar`, `/{id}/availability`, `/{id}/quote`, `/{id}/calendar.ics?token=`, `/meta/filters`, `/meta/locations`, `/meta/sitemap` |
| Bookings | `POST /api/bookings` (`409` if the dates were taken), `GET /api/bookings/mine?limit=&offset=`, `GET /{id}`, `POST /{id}/cancel` |
| Reviews | `POST /api/reviews`, `GET /api/reviews/pending`, `POST /api/reviews/{id}/reply` |
| Wishlists | `/api/wishlist` (quick heart) and `/api/wishlists` (named lists, items, `PUT /{id}/share`, public `/shared/{token}`) |
| Messaging | `/api/messages/conversations` (list/start/get/send), `/api/messages/unread-count` |
| Notifications | `/api/notifications` (+ `/unread-count`, `/{id}/read`, `/read-all`) |
| Host | `/api/host/stats · listings · bookings · amenities · reviews · superhost · earnings · earnings.csv · uploads`, `PATCH /listings/{id}/status`, `/listings/{id}/calendar` (+ `/import`) |
| Safety | `POST /api/reports`, `GET /api/reports/mine` |
| Admin | `/api/admin/overview · reports · users · listings` (admin only) |
| Meta | `GET /api/meta/rates`, `GET /api/health` |

---

## Configuration

Backend environment variables (see `backend/.env.example`; the backend reads `backend/.env` on start-up and real environment variables take precedence):

| Variable | Purpose |
|---|---|
| `JWT_SECRET` | Signs login tokens. **Set this in production** (32+ characters; a warning is logged for short or placeholder values). If unset, a random one is generated per process (everyone is logged out on restart). Generate one with `python -c "import secrets; print(secrets.token_urlsafe(48))"`. |
| `DATABASE_URL` | SQLite location (default `backend/airbnb.db`) |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins (default `http://localhost:3000`) |
| `CORS_ORIGIN_REGEX` | Optional extra-origin regex, e.g. Vercel previews (off by default) |
| `PUBLIC_BASE_URL` | This API's public URL — used for uploaded-photo and iCal links |
| `UPLOAD_DIR` | Where uploaded photos are stored with local storage (default `backend/uploads`) |
| `CLOUDINARY_CLOUD_NAME` + `CLOUDINARY_UPLOAD_PRESET` | Set both to upload listing photos to Cloudinary (unsigned preset) instead of local disk; optional `CLOUDINARY_FOLDER` (default `stayly`) |
| `EXPOSE_DEV_TOKENS` | `1` returns reset/verify tokens in API responses (no email is sent). **Dev/demo only.** |

Frontend (`frontend/.env.example`): `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL` (sitemap / Open Graph).

## Deployment

1. **Backend → Render:** create a *Blueprint* from `render.yaml` (generates `JWT_SECRET`), then replace the two
   `PLACEHOLDER` values — `CORS_ORIGINS` (your Vercel URL) and `PUBLIC_BASE_URL` (the service URL).
2. **Frontend → Vercel:** import the repo, **Root Directory = `frontend`**, set `NEXT_PUBLIC_API_URL` (your Render URL)
   and `NEXT_PUBLIC_SITE_URL`.

On Render's free plan the disk is ephemeral: SQLite is re-seeded and **uploaded photos are lost** on every restart (the
service also sleeps when idle). Attach a persistent disk and set `DATABASE_URL=sqlite:////var/data/airbnb.db` and
`UPLOAD_DIR=/var/data/uploads` to keep them (the commented block in `render.yaml` shows it). Turn `EXPOSE_DEV_TOKENS` off
if you ever wire up real email.

> **No live deployment is linked from this repository yet** — deploy it and add the URLs here.

---

## Out of scope and known limitations

**Deliberately not built** — these need paid third-party providers or are beyond an internship project:

- **Real payments and everything that depends on them:** real card/wallet processing (checkout only *simulates* a card step), pay-later, request-to-book, host accept/decline,
  refund calculation, taxes, receipts, general coupon codes (only the built-in first-booking welcome offer exists), booking holds, host-initiated cancellations, trip-change requests.
  (Cancellation policies are *displayed*; cancelling a booking just frees the dates.)
- Government-ID verification (KYC) — a "Coming soon" placeholder lives at `/identity-verification`; email verification and TOTP 2FA are real. Real email/SMS/push delivery, native mobile apps
- Co-hosts, dynamic/smart pricing, Experiences and Services as bookable products (those pages are labelled demo previews)
- Automatic iCal URL sync (imports are one-off paste/upload), collaborative wishlists, server-side listing drafts (drafts are local to the browser)
- UI translations beyond Hindi/Spanish/French; live currency is display-only

**Known limitations**

- **Double-booking is guarded in the database, on SQLite.** `booking_nights(listing_id, night)` has a primary key, so two
  workers sharing one SQLite file cannot both confirm an overlapping stay (verified with two uvicorn processes). Existing
  databases are backfilled on start-up. SQLite itself still allows a single writer at a time and isn't meant for several
  instances; on Postgres you would swap this for an exclusion constraint on `daterange(check_in, check_out)`.
- **No migrations.** Schema changes mean deleting the SQLite file (there is no Alembic).
- **JWT in `localStorage`** is simple but readable by any XSS; httpOnly cookies + CSRF protection would be the next step.
  Changing or resetting a password signs out every other device (tokens carry a password fingerprint), but there is no
  per-token revoke list or logout-everywhere button. The rate limiter is in-memory (per process).
- Messaging uses polling, not WebSockets. Notifications "email" is an in-app notification only.
- Frontend automated tests are limited to unit tests of pure helpers (formatting, card validation); there are no component or
  end-to-end tests. UI flows (search, map, booking, reviews, messaging, host pages, admin) were exercised manually in the
  browser, not every path.
- Seed photos are remote Unsplash URLs: if one disappears the UI shows a neutral placeholder instead of a broken image.
