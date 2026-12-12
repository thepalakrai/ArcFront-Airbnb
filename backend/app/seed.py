"""Seed the database with hosts, guests, listings, reviews and bookings.

Deterministic (fixed RNG seed) so every fresh database looks the same.
Every listing gets five photos — outside, living room, bedroom, kitchen and
view — chosen from curated Unsplash sets that match its category and property
type (beach hut, log cabin, haveli, desert tent, city apartment, treehouse,
pool villa, and so on). See photos_for().
"""
import random
from datetime import date, datetime, timedelta

from sqlalchemy.orm import Session

from . import models
from .services import confirmation_code, quote

rng = random.Random(42)


def PHOTO(photo_id: str, w: int = 1200, h: int = 800) -> str:
    """A cropped, web-optimised Unsplash image URL."""
    return f"https://images.unsplash.com/{photo_id}?auto=format&fit=crop&w={w}&h={h}&q=80&sat=30&con=12&exp=3"


# Warm, high-contrast interiors used as the card cover photo.
COVER_PHOTOS = [
    "photo-1615873968403-89e068629265", "photo-1611892440504-42a792e24d32",
    "photo-1540518614846-7eded433c457", "photo-1615874959474-d609969a20ed",
    "photo-1618221195710-dd6b41faaea6", "photo-1586023492125-27b2c045efd7",
    "photo-1600607687644-c7171b42498f", "photo-1583847268964-b28dc8f51f92",
    "photo-1616486338812-3dadae4b4ace",
]
LIVING_PHOTOS = [
    "photo-1522708323590-d24dbb6b0267", "photo-1560448204-e02f11c3d0e2",
    "photo-1600210492486-724fe5c67fb0", "photo-1493809842364-78817add7ffb",
    "photo-1615873968403-89e068629265", "photo-1618221195710-dd6b41faaea6",
]
BEDROOM_PHOTOS = [
    "photo-1502672260266-1c1ef2d93688", "photo-1616594039964-ae9021a400a0",
    "photo-1611892440504-42a792e24d32", "photo-1566665797739-1674de7a421a",
    "photo-1540518614846-7eded433c457", "photo-1615874959474-d609969a20ed",
]
KITCHEN_PHOTOS = [
    "photo-1556911220-bff31c812dba", "photo-1484154218962-a197022b5858",
    "photo-1600489000022-c2086d79f9d4",
]

# Exteriors and views matched to the listing category.
CATEGORY_PHOTOS = {
    "Beachfront": {
        "outside": ["photo-1499793983690-e29da59ef1c2", "photo-1566073771259-6a8506099945", "photo-1520250497591-112f2f40a3f4"],
        "view": ["photo-1507525428034-b723cf961d3e", "photo-1500534314209-a25ddb2bd429"],
    },
    "Cabins": {
        "outside": ["photo-1449158743715-0a90ebb6d2d8", "photo-1510798831971-661eb04b3739"],
        "view": ["photo-1441974231531-c6227db76b6e", "photo-1500534314209-a25ddb2bd429"],
    },
    "Mountain views": {
        "outside": ["photo-1512917774080-9991f1c4c750", "photo-1570129477492-45c003edd2be"],
        "view": ["photo-1464822759023-fed622ff2c3b", "photo-1519681393784-d120267933ba"],
    },
    "Lakefront": {
        "outside": ["photo-1600596542815-ffad4c1539a9", "photo-1600585154340-be6161a56a0c"],
        "view": ["photo-1476514525535-07fb3b4ae5f1", "photo-1501785888041-af3ef285b470"],
    },
    "Historical homes": {
        "outside": ["photo-1548013146-72479768bada", "photo-1477587458883-47145ed94245", "photo-1552465011-b4e21bf6e79a"],
        "view": ["photo-1524230572899-a752b3835840", "photo-1587474260584-136574528ed5"],
    },
    "Desert": {
        "outside": ["photo-1509316785289-025f5b846b35", "photo-1473580044384-7ba9967e16a0"],
        "view": ["photo-1473580044384-7ba9967e16a0", "photo-1509316785289-025f5b846b35"],
    },
    "Iconic cities": {
        "outside": ["photo-1600596542815-ffad4c1539a9", "photo-1568605114967-8130f3a36994"],
        "view": ["photo-1502602898657-3e91760cbb34", "photo-1486406146926-c627a92ad1ab"],
    },
    "Countryside": {
        "outside": ["photo-1570129477492-45c003edd2be", "photo-1512917774080-9991f1c4c750"],
        "view": ["photo-1500382017468-9049fed747ef", "photo-1441974231531-c6227db76b6e"],
    },
    "Amazing pools": {
        "outside": ["photo-1613490493576-7fde63acd811", "photo-1571896349842-33c89424de2d"],
        "view": ["photo-1571896349842-33c89424de2d", "photo-1613490493576-7fde63acd811"],
    },
    "Treehouses": {
        "outside": ["photo-1520250497591-112f2f40a3f4", "photo-1448375240586-882707db888b"],
        "view": ["photo-1448375240586-882707db888b", "photo-1441974231531-c6227db76b6e"],
    },
}

# A property type can refine the "outside" shot regardless of category.
TYPE_PHOTOS = {
    "Beach hut": ["photo-1499793983690-e29da59ef1c2"],
    "Cabin": ["photo-1449158743715-0a90ebb6d2d8", "photo-1510798831971-661eb04b3739"],
    "Chalet": ["photo-1510798831971-661eb04b3739", "photo-1449158743715-0a90ebb6d2d8"],
    "Cottage": ["photo-1512917774080-9991f1c4c750", "photo-1570129477492-45c003edd2be"],
    "Haveli": ["photo-1548013146-72479768bada", "photo-1477587458883-47145ed94245"],
    "Tent": ["photo-1509316785289-025f5b846b35", "photo-1473580044384-7ba9967e16a0"],
    "Apartment": ["photo-1486406146926-c627a92ad1ab", "photo-1568605114967-8130f3a36994"],
    "Loft": ["photo-1568605114967-8130f3a36994"],
    "Treehouse": ["photo-1520250497591-112f2f40a3f4"],
    "Houseboat": ["photo-1476514525535-07fb3b4ae5f1"],
    "Villa": ["photo-1600596542815-ffad4c1539a9", "photo-1613490493576-7fde63acd811"],
    "Homestay": ["photo-1570129477492-45c003edd2be", "photo-1512917774080-9991f1c4c750"],
}


def photos_for(category: str, property_type: str, key: str) -> list[str]:
    """Five stable photos: vivid cover, living room, bedroom, kitchen, view."""
    r = random.Random(key)
    cat = CATEGORY_PHOTOS.get(category, CATEGORY_PHOTOS["Countryside"])
    return [
        PHOTO(r.choice(COVER_PHOTOS)),
        PHOTO(r.choice(LIVING_PHOTOS)),
        PHOTO(r.choice(BEDROOM_PHOTOS)),
        PHOTO(r.choice(KITCHEN_PHOTOS)),
        PHOTO(r.choice(cat["view"])),
    ]


def AVATAR(key: str) -> str:
    return f"https://i.pravatar.cc/200?u={key}"


AMENITIES = [
    ("Wifi", "wifi"), ("Kitchen", "utensils"), ("Free parking", "car"), ("Air conditioning", "snowflake"),
    ("Pool", "waves"), ("Washer", "washing-machine"), ("TV", "tv"), ("Hot tub", "bath"),
    ("Gym", "dumbbell"), ("BBQ grill", "flame"), ("Fireplace", "flame"), ("Workspace", "laptop"),
    ("Breakfast", "coffee"), ("Pets allowed", "paw-print"), ("Beach access", "umbrella"),
    ("Mountain view", "mountain"), ("Garden", "trees"), ("Smoke alarm", "bell"),
]

USERS = [
    # name, email, host?, superhost?, bio
    ("Aarav Mehta", "aarav@stayly.dev", True, True, "Architect and travel lover. I design every stay myself and love sharing local gems with guests."),
    ("Priya Sharma", "priya@stayly.dev", True, True, "Hosting since 2018. I grew up in the hills and believe in slow, mindful travel."),
    ("Rohan Kapoor", "rohan@stayly.dev", True, False, "Weekend host with a few cosy city apartments. Always a message away."),
    ("Ananya Iyer", "ananya@stayly.dev", True, False, "Coastal homes and beach shacks - my family has lived by the sea for generations."),
    ("Demo Guest", "guest@stayly.dev", False, False, "Just here to explore. Frequent traveller, always curious."),
    ("Kabir Singh", "kabir@stayly.dev", False, False, "Love road trips and good coffee."),
]

# city, state, lat, lng, host idx(0-3), property types / categories that fit, base price band
PLACES = [
    ("Goa", "Goa", 15.4909, 73.8278, 3, "Beachfront", (4500, 12000)),
    ("Varkala", "Kerala", 8.7379, 76.7163, 3, "Beachfront", (3000, 8000)),
    ("Gokarna", "Karnataka", 14.5479, 74.3188, 3, "Beachfront", (2500, 6500)),
    ("Manali", "Himachal Pradesh", 32.2396, 77.1887, 1, "Cabins", (3500, 9500)),
    ("Kasol", "Himachal Pradesh", 32.0100, 77.3150, 1, "Cabins", (2200, 6000)),
    ("Mussoorie", "Uttarakhand", 30.4598, 78.0644, 1, "Mountain views", (3000, 8000)),
    ("Udaipur", "Rajasthan", 24.5854, 73.7125, 0, "Lakefront", (4000, 15000)),
    ("Jaipur", "Rajasthan", 26.9124, 75.7873, 0, "Historical homes", (3500, 14000)),
    ("Jaisalmer", "Rajasthan", 26.9157, 70.9083, 0, "Desert", (3000, 9000)),
    ("Mumbai", "Maharashtra", 19.0760, 72.8777, 2, "Iconic cities", (5000, 18000)),
    ("Bengaluru", "Karnataka", 12.9716, 77.5946, 2, "Iconic cities", (3500, 11000)),
    ("Delhi", "Delhi", 28.6139, 77.2090, 2, "Iconic cities", (3500, 12000)),
    ("Munnar", "Kerala", 10.0889, 77.0595, 1, "Countryside", (3000, 9000)),
    ("Coorg", "Karnataka", 12.3375, 75.8069, 1, "Countryside", (3500, 10000)),
    ("Alleppey", "Kerala", 9.4981, 76.3388, 3, "Amazing pools", (5000, 14000)),
    ("Rishikesh", "Uttarakhand", 30.0869, 78.2676, 0, "Treehouses", (2000, 7000)),
]

TYPE_BY_CATEGORY = {
    "Beachfront": ["Villa", "Cottage", "Apartment", "Beach hut"],
    "Cabins": ["Cabin", "Chalet", "Cottage"],
    "Mountain views": ["Cottage", "Villa", "Cabin"],
    "Lakefront": ["Haveli", "Villa", "Apartment"],
    "Historical homes": ["Haveli", "Apartment", "Villa"],
    "Desert": ["Tent", "Haveli", "Villa"],
    "Iconic cities": ["Apartment", "Loft", "Villa"],
    "Countryside": ["Homestay", "Cottage", "Villa"],
    "Amazing pools": ["Villa", "Houseboat", "Cottage"],
    "Treehouses": ["Treehouse", "Cabin", "Cottage"],
}

ADJ = ["Sunlit", "Serene", "Cozy", "Modern", "Rustic", "Elegant", "Hidden", "Peaceful", "Charming", "Breezy", "Luxe", "Quiet"]

REVIEW_TEXTS = [
    "Absolutely loved our stay! The place was spotless and exactly like the photos. Would book again.",
    "The host was incredibly responsive and gave us great local tips. The location is perfect.",
    "Beautiful property with a lovely view. We woke up every morning to the best sunrise.",
    "Very comfortable beds and a well equipped kitchen. Felt like home from day one.",
    "Great value for money. Peaceful surroundings and a super friendly host.",
    "Perfect for a weekend getaway. Check-in was smooth and the neighbourhood is lovely.",
    "A little hard to find at night, but once we arrived we were blown away by the place.",
    "Clean, cozy and charming. The photos don't do it justice!",
    "Our family had a wonderful time. Kids loved it and the host thought of everything.",
    "Exceptional stay. The attention to detail made the trip special.",
]

DESCRIPTIONS = [
    "Wake up to {view} in this {adj} {type}. Thoughtfully designed with natural materials, plenty of light and every comfort you need for a relaxing stay.",
    "Our {adj} {type} sits in the heart of {city}, a short walk from cafes, markets and local sights. Ideal for couples, families and small groups.",
    "Escape the everyday at this {adj} {type} in {city}. Spend slow mornings on the veranda, explore nearby, then return to a quiet, comfortable home base.",
]

VIEWS = {
    "Beachfront": "the sound of waves", "Cabins": "pine forests", "Mountain views": "the Himalayas",
    "Lakefront": "calm lake waters", "Historical homes": "centuries-old architecture", "Desert": "endless golden dunes",
    "Iconic cities": "the city skyline", "Countryside": "rolling green hills", "Amazing pools": "a sparkling pool",
    "Treehouses": "a canopy of trees",
}


def seed(db: Session) -> None:
    # --- amenities
    amenity_objs = [models.Amenity(name=n, icon=i) for n, i in AMENITIES]
    db.add_all(amenity_objs)

    # --- users
    users = []
    for idx, (name, email, is_host, is_super, bio) in enumerate(USERS):
        u = models.User(
            name=name, email=email, is_host=is_host, is_superhost=is_super, bio=bio,
            avatar_url=AVATAR(email), joined_at=datetime(2018 + idx % 5, 1 + idx, 10),
        )
        users.append(u)
    db.add_all(users)
    db.flush()

    hosts = users[:4]
    guests = users[4:]
    reviewers = users[2:]  # a mix of people leaving reviews

    # --- listings (2-3 per place => ~40)
    listings: list[models.Listing] = []
    for city, state, lat, lng, host_i, category, (lo, hi) in PLACES:
        count = 3 if city in ("Goa", "Manali", "Udaipur", "Jaipur", "Mumbai", "Munnar", "Alleppey", "Rishikesh") else 2
        for n in range(count):
            ptype = rng.choice(TYPE_BY_CATEGORY[category])
            adj = rng.choice(ADJ)
            price = round(rng.randint(lo, hi) / 100) * 100
            bedrooms = rng.choice([1, 1, 2, 2, 3, 4])
            max_guests = bedrooms * 2 + rng.choice([0, 1])
            desc = rng.choice(DESCRIPTIONS).format(adj=adj.lower(), type=ptype.lower(), city=city, view=VIEWS[category])
            desc += (
                f"\n\nThe space: {bedrooms} bedroom(s), a fully stocked kitchen, fast wifi and a dedicated workspace. "
                f"Your host lives nearby and is happy to arrange local experiences, airport transfers or a home-cooked meal.\n\n"
                f"Getting around: autos and cabs are easy to find, and the main sights of {city} are within a short drive."
            )
            key = f"{city}-{n}".lower().replace(" ", "")
            l = models.Listing(
                host_id=hosts[host_i].id,
                title=f"{adj} {ptype} in {city}",
                description=desc, property_type=ptype, category=category,
                city=city, state=state, country="India",
                latitude=lat + rng.uniform(-0.05, 0.05), longitude=lng + rng.uniform(-0.05, 0.05),
                price_per_night=price, cleaning_fee=rng.choice([300, 500, 800, 1000, 1500]),
                max_guests=max_guests, bedrooms=bedrooms, beds=bedrooms + rng.choice([0, 1]),
                bathrooms=max(1, bedrooms - rng.choice([0, 1])),
                created_at=datetime.utcnow() - timedelta(days=rng.randint(5, 400)),
            )
            l.images = [models.ListingImage(url=url, position=k) for k, url in enumerate(photos_for(category, ptype, key))]
            base = {"Wifi", "Kitchen", "Smoke alarm"}
            extra = rng.sample([a.name for a in amenity_objs if a.name not in base], k=rng.randint(4, 9))
            l.amenities = [a for a in amenity_objs if a.name in base | set(extra)]
            listings.append(l)
    db.add_all(listings)
    db.flush()

    # --- bookings (past stays, current, and upcoming) + reviews
    today = date.today()
    for l in listings:
        # past stays by guests -> each can have a review
        cursor = today - timedelta(days=rng.randint(40, 200))
        for _ in range(rng.randint(2, 5)):
            guest = rng.choice([g for g in users if g.id != l.host_id])
            nights = rng.randint(2, 6)
            ci = cursor
            co = ci + timedelta(days=nights)
            if co >= today - timedelta(days=2):
                break
            q = quote(l, ci, co)
            b = models.Booking(
                listing_id=l.id, guest_id=guest.id, check_in=ci, check_out=co,
                guests=min(l.max_guests, rng.randint(1, 4)), nights=q.nights, subtotal=q.subtotal,
                cleaning_fee=q.cleaning_fee, service_fee=q.service_fee, total=q.total,
                status="confirmed", confirmation_code=confirmation_code(),
                created_at=datetime.combine(ci - timedelta(days=rng.randint(5, 30)), datetime.min.time()),
            )
            db.add(b)
            db.flush()
            if rng.random() < 0.85:
                db.add(models.Review(
                    listing_id=l.id, user_id=guest.id, booking_id=b.id,
                    rating=rng.choices([3, 4, 5], weights=[1, 4, 8])[0],
                    comment=rng.choice(REVIEW_TEXTS),
                    created_at=datetime.combine(co + timedelta(days=1), datetime.min.time()),
                ))
            cursor = co + timedelta(days=rng.randint(3, 20))

        # a few upcoming bookings block dates on the calendar
        if rng.random() < 0.75:
            start = today + timedelta(days=rng.randint(7, 60))
            for _ in range(rng.randint(1, 2)):
                nights = rng.randint(2, 5)
                guest = rng.choice([g for g in users if g.id != l.host_id])
                q = quote(l, start, start + timedelta(days=nights))
                db.add(models.Booking(
                    listing_id=l.id, guest_id=guest.id, check_in=start,
                    check_out=start + timedelta(days=nights), guests=min(l.max_guests, 2),
                    nights=q.nights, subtotal=q.subtotal, cleaning_fee=q.cleaning_fee,
                    service_fee=q.service_fee, total=q.total, status="confirmed",
                    confirmation_code=confirmation_code(),
                ))
                start += timedelta(days=nights + rng.randint(5, 25))

    # make sure the demo guest has a visible upcoming + a past trip to review
    demo = guests[0]
    demo_listings = [l for l in listings if l.host_id != demo.id][:2]
    past_l, up_l = demo_listings
    for l, ci, co in (
        (past_l, today - timedelta(days=20), today - timedelta(days=16)),
        (up_l, today + timedelta(days=90), today + timedelta(days=94)),
    ):
        q = quote(l, ci, co)
        db.add(models.Booking(
            listing_id=l.id, guest_id=demo.id, check_in=ci, check_out=co, guests=2,
            nights=q.nights, subtotal=q.subtotal, cleaning_fee=q.cleaning_fee,
            service_fee=q.service_fee, total=q.total, status="confirmed",
            confirmation_code=confirmation_code(),
        ))

    db.commit()
