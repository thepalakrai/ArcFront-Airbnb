"""API tests: run with `pytest` from backend/ (uses a throwaway SQLite file)."""
import os
import tempfile
from datetime import date, timedelta

import pytest

_tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp.name}"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


GUEST = {"X-User-Id": "5"}   # Demo Guest (not a host)
HOST = {"X-User-Id": "1"}    # Aarav Mehta (host)
OTHER_HOST = {"X-User-Id": "2"}


def far(days: int) -> str:
    return (date.today() + timedelta(days=days)).isoformat()


def test_search_and_pagination(client):
    r = client.get("/api/listings?page_size=10").json()
    assert r["total"] >= 30 and len(r["items"]) == 10 and r["has_more"]
    p2 = client.get("/api/listings?page_size=10&page=2").json()
    assert {i["id"] for i in r["items"]}.isdisjoint({i["id"] for i in p2["items"]})


def test_filters(client):
    r = client.get("/api/listings?min_price=5000&max_price=8000&guests=2").json()
    assert all(5000 <= i["price_per_night"] <= 8000 for i in r["items"])


def test_booking_requires_user(client):
    r = client.post("/api/bookings", json={"listing_id": 1, "check_in": far(300), "check_out": far(302), "guests": 1})
    assert r.status_code == 401


def test_booking_flow_blocks_dates(client):
    body = {"listing_id": 10, "check_in": far(400), "check_out": far(404), "guests": 1}
    ok = client.post("/api/bookings", json=body, headers=GUEST)
    assert ok.status_code == 201
    assert ok.json()["total"] == ok.json()["subtotal"] + ok.json()["cleaning_fee"] + ok.json()["service_fee"]

    # exact overlap, partial overlap and containment are rejected
    for ci, co in [(400, 404), (402, 406), (398, 401), (401, 403)]:
        r = client.post("/api/bookings", json={**body, "check_in": far(ci), "check_out": far(co)}, headers=GUEST)
        assert r.status_code == 409, (ci, co)

    # same-day turnover is allowed
    r = client.post("/api/bookings", json={**body, "check_in": far(404), "check_out": far(406)}, headers=GUEST)
    assert r.status_code == 201

    avail = client.get("/api/listings/10/availability").json()["booked"]
    assert any(b["check_in"] == far(400) for b in avail)

    # search hides the listing for the booked range
    res = client.get(f"/api/listings?check_in={far(400)}&check_out={far(404)}&page_size=60").json()
    assert 10 not in [i["id"] for i in res["items"]]


def test_cancel_frees_dates(client):
    body = {"listing_id": 11, "check_in": far(500), "check_out": far(503), "guests": 1}
    b = client.post("/api/bookings", json=body, headers=GUEST).json()
    assert client.post("/api/bookings", json=body, headers=GUEST).status_code == 409
    assert client.post(f"/api/bookings/{b['id']}/cancel", headers=GUEST).status_code == 200
    assert client.post("/api/bookings", json=body, headers=GUEST).status_code == 201


def test_validation(client):
    bad_order = {"listing_id": 1, "check_in": far(600), "check_out": far(599), "guests": 1}
    assert client.post("/api/bookings", json=bad_order, headers=GUEST).status_code == 422
    past = {"listing_id": 1, "check_in": far(-5), "check_out": far(-2), "guests": 1}
    assert client.post("/api/bookings", json=past, headers=GUEST).status_code == 422
    too_many = {"listing_id": 1, "check_in": far(700), "check_out": far(702), "guests": 99}
    assert client.post("/api/bookings", json=too_many, headers=GUEST).status_code == 422


def test_cannot_book_own_listing(client):
    mine = client.get("/api/host/listings", headers=HOST).json()[0]["id"]
    r = client.post("/api/bookings", json={"listing_id": mine, "check_in": far(800), "check_out": far(802), "guests": 1}, headers=HOST)
    assert r.status_code == 400


def test_my_trips(client):
    trips = client.get("/api/bookings/mine", headers=GUEST).json()
    assert len(trips) >= 2 and trips[0]["listing"]["title"]


def test_wishlist(client):
    assert client.post("/api/wishlist/3", headers=GUEST).status_code == 201
    assert client.post("/api/wishlist/3", headers=GUEST).status_code == 201  # idempotent
    assert [l["id"] for l in client.get("/api/wishlist", headers=GUEST).json()] == [3]
    assert client.get("/api/listings/3", headers=GUEST).json()["is_wishlisted"] is True
    client.delete("/api/wishlist/3", headers=GUEST)
    assert client.get("/api/wishlist", headers=GUEST).json() == []


def test_host_crud_and_permissions(client):
    payload = {
        "title": "Test Treehouse", "description": "A lovely test treehouse in the woods.",
        "property_type": "Treehouse", "category": "Treehouses", "city": "Rishikesh",
        "state": "Uttarakhand", "country": "India", "price_per_night": 3000, "cleaning_fee": 200,
        "max_guests": 2, "bedrooms": 1, "beds": 1, "bathrooms": 1,
        "image_urls": ["https://picsum.photos/seed/t1/800/600"], "amenity_ids": [1, 2],
    }
    # guests cannot create listings
    assert client.post("/api/host/listings", json=payload, headers=GUEST).status_code == 403
    created = client.post("/api/host/listings", json=payload, headers=HOST)
    assert created.status_code == 201
    lid = created.json()["id"]
    assert client.get(f"/api/listings/{lid}").json()["amenities"].__len__() == 2

    # another host can't edit or delete it
    assert client.put(f"/api/host/listings/{lid}", json=payload, headers=OTHER_HOST).status_code == 403
    assert client.delete(f"/api/host/listings/{lid}", headers=OTHER_HOST).status_code == 403

    payload["price_per_night"] = 3500
    assert client.put(f"/api/host/listings/{lid}", json=payload, headers=HOST).json()["price_per_night"] == 3500

    # a listing with upcoming bookings can't be deleted
    client.post("/api/bookings", json={"listing_id": lid, "check_in": far(900), "check_out": far(902), "guests": 1}, headers=GUEST)
    assert client.delete(f"/api/host/listings/{lid}", headers=HOST).status_code == 409
    bk = client.get("/api/host/bookings", headers=HOST).json()
    assert any(b["listing_id"] == lid for b in bk)


def test_review_only_after_stay(client):
    trips = client.get("/api/bookings/mine", headers=GUEST).json()
    upcoming = next(t for t in trips if t["check_out"] > date.today().isoformat())
    r = client.post("/api/reviews", json={"booking_id": upcoming["id"], "rating": 5, "comment": "Too early"}, headers=GUEST)
    assert r.status_code == 400
    past = next(t for t in trips if t["check_out"] < date.today().isoformat() and not t["has_review"])
    ok = client.post("/api/reviews", json={"booking_id": past["id"], "rating": 5, "comment": "Lovely stay!"}, headers=GUEST)
    assert ok.status_code == 201
    again = client.post("/api/reviews", json={"booking_id": past["id"], "rating": 4, "comment": "Again"}, headers=GUEST)
    assert again.status_code == 409
