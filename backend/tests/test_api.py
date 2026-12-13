"""API tests: run with `pytest` from backend/ (uses a throwaway SQLite file and upload dir)."""
import os
import re
import tempfile
import threading
from datetime import date, timedelta

import pytest

_tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp.name}"
os.environ["UPLOAD_DIR"] = tempfile.mkdtemp(prefix="stayly-uploads-")
os.environ["JWT_SECRET"] = "test-secret-0123456789-abcdefghijklmnopqrstuvwxyz"
os.environ["EXPOSE_DEV_TOKENS"] = "1"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402
from app.routers import meta  # noqa: E402
from app.security import auth_limiter, totp_now  # noqa: E402

PASSWORD = "Stayly@123"            # every seeded account
GUEST = "guest@stayly.dev"          # Demo Guest (id 5, not a host)
KABIR = "kabir@stayly.dev"          # guest (id 6)
HOST = "aarav@stayly.dev"           # Aarav Mehta (id 1, Superhost)
OTHER_HOST = "priya@stayly.dev"     # Priya Sharma (id 2)
ADMIN = "admin@stayly.dev"


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture(autouse=True)
def _reset_limiter():
    auth_limiter.reset()


@pytest.fixture(scope="module")
def H(client):
    """H(email) -> Authorization headers for a seeded account (logs in once per account)."""
    cache: dict[str, dict] = {}

    def get(email: str) -> dict:
        if email not in cache:
            r = client.post("/api/auth/login", json={"email": email, "password": PASSWORD})
            assert r.status_code == 200, r.text
            cache[email] = {"Authorization": f"Bearer {r.json()['access_token']}"}
        return cache[email]

    return get


def far(days: int) -> str:
    return (date.today() + timedelta(days=days)).isoformat()


def new_user(client, name="Test User", is_host=False):
    email = f"user{os.urandom(4).hex()}@example.com"
    r = client.post("/api/auth/register", json={"name": name, "email": email, "password": "Passw0rd!", "is_host": is_host})
    assert r.status_code == 201, r.text
    return email, {"Authorization": f"Bearer {r.json()['access_token']}"}, r.json()["user"]


LISTING = {
    "title": "Test Treehouse", "description": "A lovely test treehouse in the woods.",
    "property_type": "Treehouse", "category": "Treehouses", "city": "Rishikesh",
    "state": "Uttarakhand", "country": "India", "price_per_night": 3000, "cleaning_fee": 200,
    "max_guests": 2, "bedrooms": 1, "beds": 1, "bathrooms": 1,
    "image_urls": ["https://picsum.photos/seed/t1/800/600"], "amenity_ids": [1, 2],
}


def make_listing(client, headers, **over):
    r = client.post("/api/host/listings", json={**LISTING, **over}, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()["id"]


# ===================================================================== auth & accounts
def test_register_login_me(client):
    email, h, user = new_user(client)
    assert user["email"] == email and user["email_verified"] is False
    assert client.get("/api/auth/me", headers=h).json()["email"] == email

    dup = client.post("/api/auth/register", json={"name": "x", "email": email.upper(), "password": "Passw0rd!"})
    assert dup.status_code == 409
    assert client.post("/api/auth/register", json={"name": "x", "email": "a@b.co", "password": "short"}).status_code == 422
    assert client.post("/api/auth/register", json={"name": "x", "email": "a@b.co", "password": "onlyletters"}).status_code == 422
    assert client.post("/api/auth/register", json={"name": "x", "email": "not-an-email", "password": "Passw0rd!"}).status_code == 422

    ok = client.post("/api/auth/login", json={"email": email, "password": "Passw0rd!"})
    assert ok.status_code == 200 and ok.json()["access_token"]
    bad = client.post("/api/auth/login", json={"email": email, "password": "wrong-pass1"})
    unknown = client.post("/api/auth/login", json={"email": "nobody@example.com", "password": "wrong-pass1"})
    assert bad.status_code == unknown.status_code == 401
    assert bad.json()["detail"] == unknown.json()["detail"]   # no account enumeration


def test_old_header_auth_and_public_user_list_are_gone(client, H):
    # the spoofable X-User-Id header no longer authenticates anyone
    assert client.get("/api/bookings/mine", headers={"X-User-Id": "5"}).status_code == 401
    assert client.get("/api/bookings/mine", headers={"Authorization": "Bearer garbage"}).status_code == 401
    # user enumeration + unauthenticated profile takeover endpoints were removed
    assert client.get("/api/users").status_code in (404, 405)
    r = client.post("/api/users", json={"name": "HACKED", "email": GUEST, "is_host": True})
    assert r.status_code in (404, 405)
    assert client.get("/api/auth/me", headers=H(GUEST)).json()["name"] == "Demo Guest"


def test_login_is_rate_limited(client):
    for _ in range(10):
        client.post("/api/auth/login", json={"email": "ratelimit@example.com", "password": "nope-nope1"})
    assert client.post("/api/auth/login", json={"email": "ratelimit@example.com", "password": "nope-nope1"}).status_code == 429


def test_password_reset_and_change(client):
    email, h, _ = new_user(client)
    r = client.post("/api/auth/forgot-password", json={"email": email})
    token = r.json()["dev_token"]
    # same message for unknown accounts, and no token leaked
    unk = client.post("/api/auth/forgot-password", json={"email": "ghost@example.com"}).json()
    assert unk["dev_token"] is None and unk["message"] == r.json()["message"]

    assert client.post("/api/auth/reset-password", json={"token": token, "new_password": "weak"}).status_code == 422
    assert client.post("/api/auth/reset-password", json={"token": token, "new_password": "NewPassw0rd"}).status_code == 200
    assert client.post("/api/auth/reset-password", json={"token": token, "new_password": "Another1Pass"}).status_code == 400  # single use
    assert client.post("/api/auth/login", json={"email": email, "password": "Passw0rd!"}).status_code == 401
    login = client.post("/api/auth/login", json={"email": email, "password": "NewPassw0rd"})
    assert login.status_code == 200

    h2 = {"Authorization": f"Bearer {login.json()['access_token']}"}
    assert client.post("/api/auth/change-password", headers=h2,
                       json={"current_password": "bad", "new_password": "Brand1NewPass"}).status_code == 400
    assert client.post("/api/auth/change-password", headers=h2,
                       json={"current_password": "NewPassw0rd", "new_password": "Brand1NewPass"}).status_code == 200
    assert client.post("/api/auth/login", json={"email": email, "password": "Brand1NewPass"}).status_code == 200


def test_email_verification_via_notification_link(client):
    email, h, _ = new_user(client)
    notes = client.get("/api/notifications", headers=h).json()
    link = next(n["link"] for n in notes["items"] if "verify" in n["title"].lower())
    token = re.search(r"token=([\w-]+)", link).group(1)
    assert client.post("/api/auth/verify-email", json={"token": "bogus"}).status_code == 400
    assert client.post("/api/auth/verify-email", json={"token": token}).status_code == 200
    assert client.get("/api/auth/me", headers=h).json()["email_verified"] is True


def test_two_factor_login(client):
    email, h, _ = new_user(client)
    setup = client.post("/api/auth/2fa/setup", headers=h).json()
    assert client.post("/api/auth/2fa/enable", headers=h, json={"code": "000000"}).status_code == 400
    assert client.post("/api/auth/2fa/enable", headers=h, json={"code": totp_now(setup["secret"])}).json()["totp_enabled"]

    r = client.post("/api/auth/login", json={"email": email, "password": "Passw0rd!"})
    assert r.status_code == 401 and r.json()["detail"] == "otp_required"
    assert client.post("/api/auth/login", json={"email": email, "password": "Passw0rd!", "otp": "123456"}).status_code == 401
    ok = client.post("/api/auth/login", json={"email": email, "password": "Passw0rd!", "otp": totp_now(setup["secret"])})
    assert ok.status_code == 200

    off = client.post("/api/auth/2fa/disable", headers=h, json={"password": "Passw0rd!", "code": totp_now(setup["secret"])})
    assert off.status_code == 200 and off.json()["totp_enabled"] is False


def test_profile_and_public_profile(client, H):
    email, h, user = new_user(client, "Pat Traveller")
    r = client.put("/api/users/me", headers=h, json={"bio": "Loves hills", "languages": "English, Hindi", "phone": "+91 99999 99999"})
    assert r.json()["bio"] == "Loves hills"
    assert client.put("/api/users/me", headers=h, json={"avatar_url": "javascript:alert(1)"}).status_code == 422

    pub = client.get(f"/api/users/{user['id']}").json()
    assert pub["name"] == "Pat Traveller" and "email" not in pub and "phone" not in pub

    host = client.get("/api/users/1").json()   # seeded Superhost
    assert host["is_host"] and host["listings"] and host["stats"]["rating"] and "email" not in host
    assert client.get("/api/users/99999").status_code == 404

    assert client.post("/api/users/me/become-host", headers=h).json()["is_host"] is True


def test_suspended_user_is_locked_out(client, H):
    email, h, user = new_user(client)
    assert client.post(f"/api/admin/users/{user['id']}/suspend", headers=h, json={"suspended": True}).status_code == 403
    assert client.post(f"/api/admin/users/{user['id']}/suspend", headers=H(ADMIN), json={"suspended": True}).status_code == 200
    assert client.get("/api/auth/me", headers=h).status_code == 403
    assert client.post("/api/auth/login", json={"email": email, "password": "Passw0rd!"}).status_code == 403


# ===================================================================== search & discovery
def test_search_and_pagination(client):
    r = client.get("/api/listings?page_size=10").json()
    assert r["total"] >= 30 and len(r["items"]) == 10 and r["has_more"]
    p2 = client.get("/api/listings?page_size=10&page=2").json()
    assert {i["id"] for i in r["items"]}.isdisjoint({i["id"] for i in p2["items"]})


def test_filters(client):
    r = client.get("/api/listings?min_price=5000&max_price=8000&guests=2").json()
    assert all(5000 <= i["price_per_night"] <= 8000 for i in r["items"])
    assert client.get("/api/listings?min_price=9000&max_price=100").status_code == 422
    # LIKE wildcards are matched literally
    assert client.get("/api/listings?location=%25").json()["total"] == 0
    assert client.get("/api/listings?location=goa").json()["total"] >= 2


def test_rating_sort_is_global_not_per_page(client):
    items = client.get("/api/listings?sort=rating&page_size=100").json()["items"]
    ratings = [i["rating"] or 0 for i in items]
    assert ratings == sorted(ratings, reverse=True)
    # and paging through it gives the same order
    p1 = client.get("/api/listings?sort=rating&page_size=10&page=1").json()["items"]
    p2 = client.get("/api/listings?sort=rating&page_size=10&page=2").json()["items"]
    assert [i["id"] for i in p1 + p2] == [i["id"] for i in items[:20]]


def test_new_filters(client):
    superhost = client.get("/api/listings?superhost=true&page_size=100").json()["items"]
    assert superhost and all(i["is_superhost"] for i in superhost)
    fav = client.get("/api/listings?guest_favourite=true&page_size=100").json()["items"]
    assert fav and all(i["is_guest_favourite"] for i in fav)
    assert all(i["self_check_in"] for i in client.get("/api/listings?self_check_in=true&page_size=100").json()["items"])
    assert all(i["cancellation_policy"] == "flexible" for i in client.get("/api/listings?free_cancellation=true&page_size=100").json()["items"])
    assert all(i["room_type"] == "private_room" for i in client.get("/api/listings?room_types=private_room&page_size=100").json()["items"])

    acc = client.get("/api/listings?accessible=true&page_size=100").json()["items"]
    assert acc
    detail = client.get(f"/api/listings/{acc[0]['id']}").json()
    assert {a["name"] for a in detail["amenities"]} & {"Step-free entry", "Wide doorways", "Accessible bathroom", "Elevator"}

    for item in client.get("/api/listings?pets=1&page_size=100").json()["items"][:5]:
        assert client.get(f"/api/listings/{item['id']}").json()["pets_allowed"] is True

    # adults + children count towards capacity, infants don't
    big = client.get("/api/listings?adults=3&children=2&page_size=100").json()["items"]
    assert all(i["max_guests"] >= 5 for i in big)
    assert client.get("/api/listings?adults=2&infants=5&page_size=100").json()["total"] >= \
        client.get("/api/listings?adults=2&children=3&page_size=100").json()["total"]


def test_map_bounds(client):
    box = "min_lat=14&max_lat=16&min_lng=73&max_lng=75"      # around Goa
    items = client.get(f"/api/listings?{box}&page_size=100").json()["items"]
    assert items and all(14 <= i["latitude"] <= 16 and 73 <= i["longitude"] <= 75 for i in items)
    assert client.get("/api/listings?min_lat=-1&max_lat=0&min_lng=0&max_lng=1").json()["total"] == 0


def test_filter_meta_and_suggestions(client):
    meta_ = client.get("/api/listings/meta/filters").json()
    assert sum(meta_["price_histogram"]) == client.get("/api/listings?page_size=1").json()["total"]
    assert "private_room" in meta_["room_types"] and "Hindi" in meta_["host_languages"]
    sug = client.get("/api/listings/meta/locations?q=calan").json()
    assert any(s["kind"] == "neighbourhood" and s["neighbourhood"] == "Calangute" for s in sug)
    assert any(s["kind"] == "city" for s in client.get("/api/listings/meta/locations?q=goa").json())


def test_total_price_with_dates_and_flexible_dates(client, H):
    body = {"listing_id": 12, "check_in": far(200), "check_out": far(203), "guests": 1}
    assert client.post("/api/bookings", json=body, headers=H(GUEST)).status_code == 201

    q = f"check_in={far(200)}&check_out={far(203)}&page_size=100"
    assert 12 not in [i["id"] for i in client.get(f"/api/listings?{q}").json()["items"]]
    # flexible by +-3 days: the free window right before the booking now matches
    flex = client.get(f"/api/listings?{q}&flex_days=3").json()["items"]
    assert 12 in [i["id"] for i in flex]

    item = next(i for i in client.get(f"/api/listings?{q}").json()["items"])
    assert item["nights"] == 3
    quote = client.get(f"/api/listings/{item['id']}/quote?check_in={far(200)}&check_out={far(203)}").json()
    assert item["total_price"] == quote["total"]


# ===================================================================== bookings, pricing rules
def test_booking_requires_login(client):
    r = client.post("/api/bookings", json={"listing_id": 1, "check_in": far(300), "check_out": far(302), "guests": 1})
    assert r.status_code == 401


def test_booking_flow_blocks_dates(client, H):
    body = {"listing_id": 10, "check_in": far(400), "check_out": far(404), "guests": 1}
    ok = client.post("/api/bookings", json=body, headers=H(GUEST))
    assert ok.status_code == 201
    b = ok.json()
    assert b["total"] == b["subtotal"] - b["discount"] + b["cleaning_fee"] + b["extra_fees"] + b["service_fee"]

    for ci, co in [(400, 404), (402, 406), (398, 401), (401, 403)]:   # exact / partial / containment
        r = client.post("/api/bookings", json={**body, "check_in": far(ci), "check_out": far(co)}, headers=H(GUEST))
        assert r.status_code == 409, (ci, co)

    r = client.post("/api/bookings", json={**body, "check_in": far(404), "check_out": far(406)}, headers=H(GUEST))
    assert r.status_code == 201   # same-day turnover is allowed

    avail = client.get("/api/listings/10/availability").json()["booked"]
    assert any(x["check_in"] == far(400) for x in avail)
    res = client.get(f"/api/listings?check_in={far(400)}&check_out={far(404)}&page_size=100").json()
    assert 10 not in [i["id"] for i in res["items"]]


def test_concurrent_bookings_cannot_double_book(client, H):
    guests = [H(GUEST), H(KABIR)]
    results: list[int] = []
    barrier = threading.Barrier(8)

    def go(i):
        c = TestClient(app)   # own client per thread (the app is already started)
        barrier.wait()
        r = c.post("/api/bookings", json={"listing_id": 30, "check_in": far(700), "check_out": far(703), "guests": 1},
                   headers=guests[i % 2])
        results.append(r.status_code)

    ts = [threading.Thread(target=go, args=(i,)) for i in range(8)]
    [t.start() for t in ts]
    [t.join() for t in ts]
    assert results.count(201) == 1 and results.count(409) == 7


def test_cancel_frees_dates(client, H):
    body = {"listing_id": 11, "check_in": far(500), "check_out": far(503), "guests": 1}
    b = client.post("/api/bookings", json=body, headers=H(GUEST)).json()
    assert client.post("/api/bookings", json=body, headers=H(GUEST)).status_code == 409
    assert client.post(f"/api/bookings/{b['id']}/cancel", headers=H(GUEST)).status_code == 200
    assert client.post("/api/bookings", json=body, headers=H(GUEST)).status_code == 201


def test_validation(client, H):
    bad_order = {"listing_id": 1, "check_in": far(600), "check_out": far(599), "guests": 1}
    assert client.post("/api/bookings", json=bad_order, headers=H(GUEST)).status_code == 422
    past = {"listing_id": 1, "check_in": far(-5), "check_out": far(-2), "guests": 1}
    assert client.post("/api/bookings", json=past, headers=H(GUEST)).status_code == 422
    too_many = {"listing_id": 1, "check_in": far(700), "check_out": far(702), "guests": 99}
    assert client.post("/api/bookings", json=too_many, headers=H(GUEST)).status_code == 422


def test_cannot_book_own_listing(client, H):
    mine = client.get("/api/host/listings", headers=H(HOST)).json()[0]["id"]
    r = client.post("/api/bookings", json={"listing_id": mine, "check_in": far(800), "check_out": far(802), "guests": 1},
                    headers=H(HOST))
    assert r.status_code == 400


def test_my_trips(client, H):
    trips = client.get("/api/bookings/mine", headers=H(GUEST)).json()
    assert len(trips) >= 2 and trips[0]["listing"]["title"] and "review_deadline" in trips[0]


def test_stay_rules_min_max_notice_pets(client, H):
    host = H(OTHER_HOST)
    lid = make_listing(client, host, min_nights=2, max_nights=5, advance_notice_days=3, pets_allowed=False)
    book = lambda ci, co, **kw: client.post("/api/bookings", headers=H(GUEST), json={  # noqa: E731
        "listing_id": lid, "check_in": far(ci), "check_out": far(co), "guests": 1, **kw})
    assert book(40, 41).status_code == 422                 # below minimum stay
    assert book(40, 46).status_code == 422                 # above maximum stay
    assert book(1, 3).status_code == 422                   # not enough notice
    assert book(40, 42, pets=1).status_code == 422         # pets not allowed
    ok = book(40, 42, infants=1)
    assert ok.status_code == 201 and ok.json()["infants"] == 1
    # the quote endpoint explains the rule to the booking widget
    q = client.get(f"/api/listings/{lid}/quote?check_in={far(50)}&check_out={far(51)}")
    assert q.status_code == 422 and "minimum" in q.json()["detail"].lower()
    # ... and the search hides listings whose minimum stay isn't met
    hidden = client.get(f"/api/listings?check_in={far(60)}&check_out={far(61)}&page_size=100").json()["items"]
    assert lid not in [i["id"] for i in hidden]


def test_pricing_rules(client, H):
    host = H(OTHER_HOST)
    lid = make_listing(client, host, price_per_night=1000, weekend_price=2000, cleaning_fee=500,
                       weekly_discount_pct=10, extra_guest_fee=300, extra_guest_after=2, pet_fee=400,
                       pets_allowed=True, max_guests=4)
    d = date.today() + timedelta(days=60)
    monday = d + timedelta(days=(7 - d.weekday()) % 7)
    ci, co = monday.isoformat(), (monday + timedelta(days=7)).isoformat()
    q = client.get(f"/api/listings/{lid}/quote?check_in={ci}&check_out={co}&guests=4&pets=1").json()
    assert q["subtotal"] == 5 * 1000 + 2 * 2000            # Fri + Sat nights use the weekend price
    assert q["discount"] == 900 and "Weekly" in q["discount_label"]
    assert q["extra_guest_fee"] == 2 * 300 * 7 and q["pet_fee"] == 400
    assert q["service_fee"] == round((9000 - 900) * 0.14)
    assert q["total"] == 9000 - 900 + 500 + 4200 + 400 + q["service_fee"]

    b = client.post("/api/bookings", headers=H(GUEST), json={"listing_id": lid, "check_in": ci, "check_out": co,
                                                           "guests": 4, "pets": 1}).json()
    assert b["total"] == q["total"] and b["discount"] == 900 and b["extra_fees"] == 4600


# ===================================================================== listing detail & host tools
def test_listing_detail_has_rules_and_ratings(client):
    d = client.get("/api/listings/1").json()
    assert d["house_rules"] and d["check_in_time"] and d["cancellation_policy"] in ("flexible", "moderate", "strict")
    assert d["sleeping_arrangements"] and d["images"][0]["caption"] == "Exterior"
    assert set(d["category_ratings"]) == {"cleanliness", "accuracy", "checkin", "communication", "location", "value"}
    assert d["reviews"] and len(d["reviews"]) <= 6 and sum(d["rating_breakdown"].values()) == d["review_count"]
    assert client.get("/api/listings/1/similar").json()


def test_review_listing_pagination_search_sort(client):
    lid = next(i["id"] for i in client.get("/api/listings?sort=rating&page_size=5").json()["items"] if i["review_count"] >= 4)
    p1 = client.get(f"/api/listings/{lid}/reviews?page_size=2").json()
    assert len(p1["items"]) == 2 and p1["has_more"] and p1["total"] >= 4
    hi = client.get(f"/api/listings/{lid}/reviews?sort=highest&page_size=50").json()["items"]
    assert [r["rating"] for r in hi] == sorted((r["rating"] for r in hi), reverse=True)
    word = client.get(f"/api/listings/{lid}/reviews?q=zzzz-no-match").json()
    assert word["total"] == 0
    assert all(r["author_role"] == "guest" for r in hi)


def test_host_crud_and_permissions(client, H):
    guest, host, other = H(GUEST), H(HOST), H(OTHER_HOST)
    assert client.post("/api/host/listings", json=LISTING, headers=guest).status_code == 403
    lid = make_listing(client, host)
    assert len(client.get(f"/api/listings/{lid}").json()["amenities"]) == 2

    # other hosts get 404 (not 403) so listing ids can't be probed
    assert client.put(f"/api/host/listings/{lid}", json=LISTING, headers=other).status_code == 404
    assert client.delete(f"/api/host/listings/{lid}", headers=other).status_code == 404

    payload = {**LISTING, "price_per_night": 3500}
    assert client.put(f"/api/host/listings/{lid}", json=payload, headers=host).json()["price_per_night"] == 3500
    edit = client.get(f"/api/host/listings/{lid}", headers=host).json()
    assert edit["price_per_night"] == 3500 and edit["image_urls"] == LISTING["image_urls"]

    client.post("/api/bookings", json={"listing_id": lid, "check_in": far(900), "check_out": far(902), "guests": 1}, headers=guest)
    assert client.delete(f"/api/host/listings/{lid}", headers=host).status_code == 409
    assert any(b["listing_id"] == lid for b in client.get("/api/host/bookings", headers=host).json())


def test_listing_input_validation(client, H):
    host = H(HOST)
    for bad in (
        {"image_urls": ["javascript:alert(1)"]}, {"category": "nonsense"}, {"property_type": "<script>"},
        {"latitude": 9999}, {"longitude": -9999}, {"min_nights": 5, "max_nights": 2},
        {"check_in_time": "25:99"}, {"image_urls": ["https://x.co/a.jpg"] * 21}, {"cancellation_policy": "whenever"},
    ):
        assert client.post("/api/host/listings", json={**LISTING, **bad}, headers=host).status_code == 422, bad


def test_pause_and_republish_listing(client, H):
    host = H(OTHER_HOST)
    lid = make_listing(client, host)
    assert client.patch(f"/api/host/listings/{lid}/status", json={"status": "unlisted"}, headers=host).json()["status"] == "unlisted"
    assert lid not in [i["id"] for i in client.get("/api/listings?page_size=100&sort=newest").json()["items"]]
    assert client.get(f"/api/listings/{lid}").status_code == 404                       # public: hidden
    assert client.get(f"/api/listings/{lid}", headers=host).status_code == 200         # owner still sees it
    assert client.post("/api/bookings", headers=H(GUEST), json={"listing_id": lid, "check_in": far(30),
                                                              "check_out": far(32), "guests": 1}).status_code == 409
    assert client.patch(f"/api/host/listings/{lid}/status", json={"status": "published"}, headers=host).status_code == 200
    assert client.get(f"/api/listings/{lid}").status_code == 200


def test_host_calendar_block_price_and_ics(client, H):
    host, guest = H(OTHER_HOST), H(GUEST)
    lid = make_listing(client, host, price_per_night=1000)

    # block 3 nights
    r = client.put(f"/api/host/listings/{lid}/calendar", headers=host,
                   json={"start_date": far(120), "end_date": far(122), "action": "block"})
    assert r.json() == {"updated": 3, "skipped_booked": 0}
    blocked = client.get(f"/api/listings/{lid}/availability").json()["booked"]
    assert {"check_in": far(120), "check_out": far(123)} in blocked
    assert client.post("/api/bookings", headers=guest, json={"listing_id": lid, "check_in": far(121), "check_out": far(124),
                                                           "guests": 1}).status_code == 409
    assert lid not in [i["id"] for i in client.get(f"/api/listings?check_in={far(120)}&check_out={far(122)}&page_size=100").json()["items"]]

    # custom price on one night changes the quote
    client.put(f"/api/host/listings/{lid}/calendar", headers=host,
               json={"start_date": far(130), "end_date": far(130), "action": "set_price", "price": 5000})
    q = client.get(f"/api/listings/{lid}/quote?check_in={far(130)}&check_out={far(132)}").json()
    assert q["subtotal"] == 5000 + 1000
    month = far(130)[:7]
    cal = client.get(f"/api/host/listings/{lid}/calendar?month={month}", headers=host).json()
    day = next(d for d in cal["days"] if d["date"] == far(130))
    assert day["price"] == 5000 and day["custom_price"]
    client.put(f"/api/host/listings/{lid}/calendar", headers=host,
               json={"start_date": far(130), "end_date": far(130), "action": "clear_price"})
    assert client.get(f"/api/listings/{lid}/quote?check_in={far(130)}&check_out={far(132)}").json()["subtotal"] == 2000

    # cannot block over a confirmed booking
    client.post("/api/bookings", headers=guest, json={"listing_id": lid, "check_in": far(140), "check_out": far(142), "guests": 1})
    r = client.put(f"/api/host/listings/{lid}/calendar", headers=host,
                   json={"start_date": far(139), "end_date": far(143), "action": "block"})
    assert r.json()["skipped_booked"] == 2 and r.json()["updated"] == 3

    # iCal export (secret token) and import
    url = cal["ical_export_url"]
    path = url[url.index("/api/"):]
    ics = client.get(path)
    assert ics.status_code == 200 and "BEGIN:VCALENDAR" in ics.text and "Blocked" in ics.text and "Reserved" in ics.text
    assert client.get(path.split("token=")[0] + "token=wrong").status_code == 404

    other_ics = ("BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:%s\r\nDTEND;VALUE=DATE:%s\r\nSUMMARY:Airbnb\r\nEND:VEVENT\r\nEND:VCALENDAR"
                 % (far(200).replace("-", ""), far(203).replace("-", "")))
    imp = client.post(f"/api/host/listings/{lid}/calendar/import", headers=host, json={"ics": other_ics})
    assert imp.json()["updated"] == 3
    assert {"check_in": far(200), "check_out": far(203)} in client.get(f"/api/listings/{lid}/availability").json()["booked"]
    assert client.post(f"/api/host/listings/{lid}/calendar/import", headers=host, json={"ics": "nope"}).status_code == 422
    # another host can't touch it
    assert client.put(f"/api/host/listings/{lid}/calendar", headers=H(HOST),
                      json={"start_date": far(10), "end_date": far(11), "action": "block"}).status_code == 404


def test_host_earnings_and_superhost(client, H):
    host = H(HOST)
    stats = client.get("/api/host/stats", headers=host).json()
    assert stats["total_bookings"] > 0 and stats["total_earnings"] > 0

    year = date.today().year
    e = client.get(f"/api/host/earnings?year={year}", headers=host).json()
    assert len(e["months"]) == 12 and e["total_net"] == sum(m["net"] for m in e["months"])
    assert all(p["status"] in ("paid", "scheduled") for p in e["payouts"])
    csv_ = client.get(f"/api/host/earnings.csv?year={year}", headers=host)
    assert csv_.headers["content-type"].startswith("text/csv") and csv_.text.startswith("booking_id,")
    assert client.get("/api/host/earnings", headers=H(GUEST)).status_code == 403

    sh = client.get("/api/host/superhost", headers=host).json()
    assert sh["is_superhost"] is True and {c["key"] for c in sh["criteria"]} == {"rating", "stays", "response_rate"}
    assert all(c["met"] for c in sh["criteria"])


def test_photo_upload(client, H):
    png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
    ok = client.post("/api/host/uploads", headers=H(HOST), files={"file": ("a.png", png, "image/png")})
    assert ok.status_code == 201 and ok.json()["url"].endswith(".png")
    name = ok.json()["url"].rsplit("/", 1)[1]
    assert client.get(f"/media/{name}").status_code == 200
    # content is sniffed, not trusted from the filename / header
    fake = client.post("/api/host/uploads", headers=H(HOST), files={"file": ("evil.png", b"<script>x</script>", "image/png")})
    assert fake.status_code == 415
    big = client.post("/api/host/uploads", headers=H(HOST), files={"file": ("b.png", png + b"0" * (5 * 1024 * 1024), "image/png")})
    assert big.status_code == 413
    assert client.post("/api/host/uploads", headers=H(GUEST), files={"file": ("a.png", png, "image/png")}).status_code == 403
    assert client.post("/api/host/uploads", files={"file": ("a.png", png, "image/png")}).status_code == 401


def test_photo_upload_to_cloud(client, H, monkeypatch):
    """With Cloudinary configured, the same endpoint returns the provider's URL."""
    from app import config, storage

    captured = {}

    class FakeResponse:
        def raise_for_status(self):
            pass

        def json(self):
            return {"secure_url": "https://res.cloudinary.com/demo/image/upload/stayly/a.png"}

    def fake_post(url, **kwargs):
        captured["url"] = url
        captured["fields"] = kwargs["data"]
        return FakeResponse()

    monkeypatch.setattr(storage.httpx, "post", fake_post)
    monkeypatch.setattr(config, "CLOUDINARY_CLOUD_NAME", "demo")
    monkeypatch.setattr(config, "CLOUDINARY_UPLOAD_PRESET", "unsigned-preset")
    monkeypatch.setattr(config, "STORAGE_BACKEND", "cloudinary")

    png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
    res = client.post("/api/host/uploads", headers=H(HOST), files={"file": ("a.png", png, "image/png")})
    assert res.status_code == 201
    assert res.json()["url"].startswith("https://res.cloudinary.com/")
    assert captured["url"] == "https://api.cloudinary.com/v1_1/demo/image/upload"
    assert captured["fields"]["upload_preset"] == "unsigned-preset"


# ===================================================================== wishlists
def test_wishlist_heart(client, H):
    g = H(KABIR)
    assert client.post("/api/wishlist/3", headers=g).status_code == 201
    assert client.post("/api/wishlist/3", headers=g).status_code == 201  # idempotent
    assert [l["id"] for l in client.get("/api/wishlist", headers=g).json()] == [3]
    assert client.get("/api/listings/3", headers=g).json()["is_wishlisted"] is True
    client.delete("/api/wishlist/3", headers=g)
    assert client.get("/api/wishlist", headers=g).json() == []


def test_named_and_shared_wishlists(client, H):
    email, g, _ = new_user(client)
    wl = client.post("/api/wishlists", headers=g, json={"name": "Hill trip"}).json()
    assert client.post("/api/wishlists", headers=g, json={"name": "Hill trip"}).status_code == 409

    assert client.post(f"/api/wishlists/{wl['id']}/items/4", headers=g).status_code == 201
    assert client.post(f"/api/wishlists/{wl['id']}/items/5", headers=g).status_code == 201
    summary = client.get("/api/wishlists?listing_id=4", headers=g).json()
    assert summary[0]["count"] == 2 and summary[0]["has_listing"] and summary[0]["cover_image"]
    assert client.get("/api/listings/4", headers=g).json()["is_wishlisted"] is True

    # private until shared
    assert client.get("/api/wishlists/shared/whatever").status_code == 404
    shared = client.put(f"/api/wishlists/{wl['id']}/share", headers=g, json={"shared": True}).json()
    pub = client.get(f"/api/wishlists/shared/{shared['share_token']}")      # no login needed
    assert pub.status_code == 200 and len(pub.json()["items"]) == 2
    client.put(f"/api/wishlists/{wl['id']}/share", headers=g, json={"shared": False})
    assert client.get(f"/api/wishlists/shared/{shared['share_token']}").status_code == 404

    # other users can't read or edit it
    assert client.get(f"/api/wishlists/{wl['id']}", headers=H(KABIR)).status_code == 404
    assert client.delete(f"/api/wishlists/{wl['id']}/items/4", headers=g).json() == {"saved": False}
    assert client.patch(f"/api/wishlists/{wl['id']}", headers=g, json={"name": "Renamed"}).json()["name"] == "Renamed"
    assert client.delete(f"/api/wishlists/{wl['id']}", headers=g).status_code == 204


# ===================================================================== reviews (double-blind)
def test_double_blind_reviews_replies_and_categories(client, H):
    guest = H(GUEST)
    trips = client.get("/api/bookings/mine", headers=guest).json()
    today = date.today().isoformat()
    upcoming = next(t for t in trips if t["check_out"] > today)
    assert client.post("/api/reviews", json={"booking_id": upcoming["id"], "rating": 5, "comment": "Too early"},
                       headers=guest).status_code == 400

    stay = next(t for t in trips if far(-14) <= t["check_out"] < today and not t["has_review"])   # just ended
    lid = stay["listing_id"]
    host_headers = next(h for h in (H(HOST), H(OTHER_HOST), H("rohan@stayly.dev"), H("ananya@stayly.dev"))
                        if lid in [l["id"] for l in client.get("/api/host/listings", headers=h).json()])

    pend_guest = client.get("/api/reviews/pending", headers=guest).json()
    pend_host = client.get("/api/reviews/pending", headers=host_headers).json()
    assert any(p["booking_id"] == stay["id"] and p["role"] == "guest" for p in pend_guest)
    assert any(p["booking_id"] == stay["id"] and p["role"] == "host" for p in pend_host)

    before = client.get(f"/api/listings/{lid}").json()
    cats = {"cleanliness": 5, "accuracy": 4, "checkin": 5, "communication": 5, "location": 4, "value": 5}
    r = client.post("/api/reviews", headers=guest, json={
        "booking_id": stay["id"], "rating": 5, "comment": "Lovely stay!", "categories": cats,
        "private_feedback": "The geyser was slow."})
    assert r.status_code == 201
    assert client.post("/api/reviews", headers=guest, json={"booking_id": stay["id"], "rating": 4, "comment": "Again"}).status_code == 409

    # hidden until the host reviews too (or the 14 days end)
    mid = client.get(f"/api/listings/{lid}").json()
    assert mid["review_count"] == before["review_count"]
    assert "Lovely stay!" not in [x["comment"] for x in client.get(f"/api/listings/{lid}/reviews?page_size=50").json()["items"]]
    assert client.get("/api/host/reviews", headers=host_headers).json()[0]["comment"] != "Lovely stay!"
    assert any("reviewed" in n["title"] for n in client.get("/api/notifications", headers=host_headers).json()["items"])

    assert client.post("/api/reviews", headers=host_headers,
                       json={"booking_id": stay["id"], "rating": 5, "comment": "Great guests"}).status_code == 201
    after = client.get(f"/api/listings/{lid}").json()
    assert after["review_count"] == before["review_count"] + 1
    assert any(x["comment"] == "Lovely stay!" for x in after["reviews"] + client.get(f"/api/listings/{lid}/reviews?page_size=50").json()["items"])
    assert after["category_ratings"]["cleanliness"] is not None

    # host sees private feedback and can reply once
    mine = next(x for x in client.get("/api/host/reviews", headers=host_headers).json() if x["comment"] == "Lovely stay!")
    assert mine["private_feedback"] == "The geyser was slow."
    assert client.post(f"/api/reviews/{mine['id']}/reply", headers=host_headers, json={"text": "Thank you!"}).json()["host_reply"] == "Thank you!"
    assert client.post(f"/api/reviews/{mine['id']}/reply", headers=host_headers, json={"text": "Again"}).status_code == 409
    other_host = H("rohan@stayly.dev") if host_headers is not H("rohan@stayly.dev") else H(HOST)
    assert client.post(f"/api/reviews/{mine['id']}/reply", headers=other_host, json={"text": "Not mine"}).status_code == 404
    # public view never leaks private feedback
    assert all(x["private_feedback"] is None for x in client.get(f"/api/listings/{lid}/reviews?page_size=50").json()["items"])
    # the host's review of the guest appears on the guest's profile
    prof = client.get("/api/users/5").json()
    assert any(x["comment"] == "Great guests" for x in prof["reviews_as_guest"])


def test_review_window_closed(client, H):
    host = H(HOST)
    old = next(b for b in client.get("/api/host/bookings", headers=host).json()
               if b["check_out"] < far(-20) and not b["has_host_review"] and b["status"] == "confirmed")
    r = client.post("/api/reviews", headers=host, json={"booking_id": old["id"], "rating": 5, "comment": "Too late now"})
    assert r.status_code == 400 and "window" in r.json()["detail"]
    # strangers can't review someone else's stay
    _, stranger, _ = new_user(client)
    assert client.post("/api/reviews", headers=stranger, json={"booking_id": old["id"], "rating": 5, "comment": "Not mine"}).status_code == 404


# ===================================================================== messaging & notifications
def test_messaging_flow(client, H):
    guest, host = H(KABIR), H(OTHER_HOST)
    lid = client.get("/api/host/listings", headers=host).json()[0]["id"]

    assert client.post("/api/messages/conversations", headers=host, json={"listing_id": lid, "body": "hi me"}).status_code == 400
    assert client.post("/api/messages/conversations", json={"listing_id": lid, "body": "hi"}).status_code == 401

    c = client.post("/api/messages/conversations", headers=guest, json={"listing_id": lid, "body": "Is the pool heated?"}).json()
    again = client.post("/api/messages/conversations", headers=guest, json={"listing_id": lid, "body": "Also: parking?"}).json()
    assert again["id"] == c["id"] and len(again["messages"]) == 2      # same thread is reused

    inbox = client.get("/api/messages/conversations", headers=host).json()
    mine = next(x for x in inbox if x["id"] == c["id"])
    assert mine["unread_count"] == 2 and mine["my_role"] == "host" and mine["partner"]["name"] == "Kabir Singh"
    assert client.get("/api/messages/unread-count", headers=host).json()["unread"] >= 2

    detail = client.get(f"/api/messages/conversations/{c['id']}", headers=host).json()      # opening marks them read
    assert [m["body"] for m in detail["messages"]] == ["Is the pool heated?", "Also: parking?"]
    assert next(x for x in client.get("/api/messages/conversations", headers=host).json() if x["id"] == c["id"])["unread_count"] == 0

    last = detail["messages"][-1]["id"]
    sent = client.post(f"/api/messages/conversations/{c['id']}/messages", headers=host, json={"body": "Yes, and free parking."})
    assert sent.status_code == 201
    poll = client.get(f"/api/messages/conversations/{c['id']}?after_id={last}", headers=guest).json()
    assert [m["body"] for m in poll["messages"]] == ["Yes, and free parking."]

    assert client.get(f"/api/messages/conversations/{c['id']}", headers=H(GUEST)).status_code == 404      # outsiders
    assert client.post(f"/api/messages/conversations/{c['id']}/messages", headers=H(GUEST), json={"body": "hi"}).status_code == 404
    assert client.post(f"/api/messages/conversations/{c['id']}/messages", headers=host, json={"body": "   "}).status_code == 422


def test_notifications(client, H):
    host = H(HOST)
    before = client.get("/api/notifications/unread-count", headers=host).json()["unread"]
    mine = client.get("/api/host/listings", headers=host).json()[2]["id"]
    assert client.post("/api/bookings", headers=H(KABIR), json={"listing_id": mine, "check_in": far(950), "check_out": far(952), "guests": 1}).status_code == 201
    page = client.get("/api/notifications", headers=host).json()
    assert page["unread"] == before + 1 and page["items"][0]["title"].startswith("New booking")
    nid = page["items"][0]["id"]
    assert client.post(f"/api/notifications/{nid}/read", headers=H(KABIR)).status_code == 404
    assert client.post(f"/api/notifications/{nid}/read", headers=host).json()["unread"] == before
    assert client.post("/api/notifications/read-all", headers=host).json() == {"unread": 0}


# ===================================================================== safety, admin, platform
def test_reports_and_admin_moderation(client, H):
    host, guest, admin = H(OTHER_HOST), H(KABIR), H(ADMIN)
    lid = make_listing(client, host, title="Suspicious listing")

    assert client.post("/api/reports", json={"kind": "listing", "target_id": lid, "reason": "Scam"}).status_code == 401
    assert client.post("/api/reports", headers=guest, json={"kind": "listing", "target_id": 99999, "reason": "Scam"}).status_code == 404
    rep = client.post("/api/reports", headers=guest, json={"kind": "listing", "target_id": lid, "reason": "Scam", "details": "Fake photos"})
    assert rep.status_code == 201 and rep.json()["target_label"] == "Suspicious listing"
    sup = client.post("/api/reports", headers=guest, json={"kind": "support", "reason": "Account help", "details": "Please help"})
    assert sup.status_code == 201

    assert client.get("/api/admin/reports", headers=guest).status_code == 403
    assert client.get("/api/admin/overview", headers=host).status_code == 403
    assert client.get("/api/admin/overview", headers=admin).json()["open_reports"] >= 2
    open_ids = [r["id"] for r in client.get("/api/admin/reports?status=open", headers=admin).json()]
    assert rep.json()["id"] in open_ids

    done = client.post(f"/api/admin/reports/{rep.json()['id']}/resolve", headers=admin, json={"action": "unlist_listing", "note": "Removed"})
    assert done.json()["status"] == "resolved"
    assert client.get(f"/api/listings/{lid}").status_code == 404
    assert client.post(f"/api/admin/reports/{rep.json()['id']}/resolve", headers=admin, json={"action": "dismiss"}).status_code == 409
    assert any("unlisted" in n["title"] for n in client.get("/api/notifications", headers=host).json()["items"])
    assert client.post(f"/api/admin/reports/{sup.json()['id']}/resolve", headers=admin, json={"action": "dismiss"}).json()["status"] == "dismissed"


def test_currency_rates_live_and_fallback(client, monkeypatch):
    monkeypatch.setattr(meta, "_cache", {"at": 0.0, "data": None})
    monkeypatch.setattr(meta, "_fetch_live", lambda: None)
    r = client.get("/api/meta/rates").json()
    assert r["source"] == "fallback" and r["rates"]["INR"] == 1 and r["rates"]["USD"] > 0

    monkeypatch.setattr(meta, "_cache", {"at": 0.0, "data": None})
    monkeypatch.setattr(meta, "_fetch_live", lambda: {"INR": 1.0, "USD": 0.0111, "EUR": 0.0101, "GBP": 0.0088,
                                                      "JPY": 1.7, "AUD": 0.017})
    r = client.get("/api/meta/rates").json()
    assert r["source"] == "live" and r["rates"]["USD"] == 0.0111 and r["rates"]["CAD"] > 0   # others fall back


def test_sitemap_ids(client):
    ids = client.get("/api/listings/meta/sitemap").json()
    assert len(ids) >= 30 and {"id", "created_at"} <= set(ids[0])


# ===================================================================== welcome offer
def test_welcome_offer_first_booking_only(client, H):
    host = H(OTHER_HOST)
    lid = make_listing(client, host, price_per_night=1000, cleaning_fee=0)
    q = f"check_in={far(80)}&check_out={far(82)}"

    anon = client.get(f"/api/listings/{lid}/quote?{q}").json()
    assert anon["discount"] == 0                                        # logged-out visitors: not applied

    _, h, _ = new_user(client)
    mine = client.get(f"/api/listings/{lid}/quote?{q}", headers=h).json()
    assert mine["discount"] == 200 and "Welcome offer (10%)" in mine["discount_label"]
    assert mine["service_fee"] == round(1800 * 0.14)

    b = client.post("/api/bookings", headers=h, json={"listing_id": lid, "check_in": far(80), "check_out": far(82), "guests": 1}).json()
    assert b["discount"] == 200 and b["total"] == mine["total"]

    # used up: the next quote (even after cancelling) has no offer
    client.post(f"/api/bookings/{b['id']}/cancel", headers=h)
    again = client.get(f"/api/listings/{lid}/quote?check_in={far(90)}&check_out={far(92)}", headers=h).json()
    assert again["discount"] == 0

    # seeded guests with history never get it
    assert client.get(f"/api/listings/{lid}/quote?{q}", headers=H(GUEST)).json()["discount"] == 0


# ===================================================================== hardening: DB guard, deletion, access, tokens
def test_database_blocks_overlap_even_if_app_check_is_bypassed(client, H, monkeypatch):
    """Simulates a second worker process that passed the in-app availability check at the same moment:
    the (listing_id, night) primary key of booking_nights must still reject the overlapping booking."""
    from app import services
    lid = make_listing(client, H(HOST))
    body = {"listing_id": lid, "check_in": far(1300), "check_out": far(1304), "guests": 1}
    assert client.post("/api/bookings", json=body, headers=H(GUEST)).status_code == 201
    monkeypatch.setattr(services, "has_overlap", lambda *a, **k: False)   # app-level check "passes"
    overlap = {**body, "check_in": far(1302), "check_out": far(1306)}
    assert client.post("/api/bookings", json=overlap, headers=H(KABIR)).status_code == 409
    mine = client.get("/api/bookings/mine", headers=H(KABIR)).json()
    assert not any(b["listing_id"] == lid for b in mine)          # the losing booking was rolled back
    adjacent = {**body, "check_in": far(1304), "check_out": far(1306)}   # same-day turnover is still fine
    assert client.post("/api/bookings", json=adjacent, headers=H(KABIR)).status_code == 201


def test_listing_with_booking_history_cannot_be_deleted(client, H):
    host, guest = H(HOST), H(GUEST)
    lid = make_listing(client, host)
    b = client.post("/api/bookings", json={"listing_id": lid, "check_in": far(1400), "check_out": far(1402), "guests": 1},
                    headers=guest).json()
    client.post(f"/api/bookings/{b['id']}/cancel", headers=guest)        # even a cancelled booking is history
    r = client.delete(f"/api/host/listings/{lid}", headers=host)
    assert r.status_code == 409 and "Pause" in r.json()["detail"]
    assert client.get("/api/bookings/mine", headers=guest).json()                # trips survive
    fresh = make_listing(client, host)                                           # no bookings -> deletable
    assert client.delete(f"/api/host/listings/{fresh}", headers=host).status_code == 204


def test_unlisted_listing_is_hidden_from_sub_endpoints(client, H):
    host = H(HOST)
    lid = make_listing(client, host)
    for path in ("availability", "reviews", "similar"):
        assert client.get(f"/api/listings/{lid}/{path}").status_code == 200
    client.patch(f"/api/host/listings/{lid}/status", json={"status": "unlisted"}, headers=host)
    for path in ("availability", "reviews", "similar"):
        assert client.get(f"/api/listings/{lid}/{path}").status_code == 404
        assert client.get(f"/api/listings/{lid}/{path}", headers=host).status_code == 200   # the host still can


def test_password_change_signs_out_other_sessions(client):
    email, old, _ = new_user(client)
    r = client.post("/api/auth/change-password", headers=old,
                    json={"current_password": "Passw0rd!", "new_password": "N3wPassw0rd!"})
    assert r.status_code == 200
    fresh = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert client.get("/api/auth/me", headers=old).status_code == 401      # the stolen / old token is dead
    assert client.get("/api/auth/me", headers=fresh).status_code == 200    # this device stays signed in


def test_password_reset_signs_out_existing_sessions(client):
    email, old, _ = new_user(client)
    token = client.post("/api/auth/forgot-password", json={"email": email}).json()["dev_token"]
    assert client.post("/api/auth/reset-password", json={"token": token, "new_password": "Res3tPassw0rd!"}).status_code == 200
    assert client.get("/api/auth/me", headers=old).status_code == 401


def test_change_password_is_rate_limited(client):
    _, h, _ = new_user(client)
    codes = [client.post("/api/auth/change-password", headers=h,
                         json={"current_password": "wrong-pass-1", "new_password": "N3wPassw0rd!"}).status_code
             for _ in range(12)]
    assert codes[:10] == [400] * 10 and codes[10] == 429


def test_booking_lists_support_limit_and_offset(client, H):
    guest = H(GUEST)
    everything = client.get("/api/bookings/mine", headers=guest).json()
    assert len(everything) >= 3
    page = client.get("/api/bookings/mine", params={"limit": 2, "offset": 1}, headers=guest).json()
    assert [b["id"] for b in page] == [b["id"] for b in everything[1:3]]
    host_all = client.get("/api/host/bookings", headers=H(HOST)).json()
    assert len(client.get("/api/host/bookings", params={"limit": 1}, headers=H(HOST)).json()) == 1 <= len(host_all)
    assert client.get("/api/bookings/mine", params={"limit": 0}, headers=guest).status_code == 422


def test_dotenv_loader_respects_real_environment(tmp_path, monkeypatch):
    from app import config
    f = tmp_path / ".env"
    f.write_text('# comment\nFOO_FROM_FILE=hello\nQUOTED="a b"\nALREADY_SET=from-file\n')
    monkeypatch.setenv("ALREADY_SET", "from-env")
    monkeypatch.delenv("FOO_FROM_FILE", raising=False)
    monkeypatch.delenv("QUOTED", raising=False)
    config._load_dotenv(str(f))
    assert os.environ["FOO_FROM_FILE"] == "hello" and os.environ["QUOTED"] == "a b"
    assert os.environ["ALREADY_SET"] == "from-env"
    monkeypatch.delenv("FOO_FROM_FILE"); monkeypatch.delenv("QUOTED")
    config._load_dotenv(str(tmp_path / "missing.env"))   # no file is fine
