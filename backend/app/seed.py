"""Seed the database with hosts, guests, listings, reviews and bookings.

Deterministic (fixed RNG seed) so every fresh database looks the same.
Every listing gets five photos — outside, living room, bedroom, kitchen and
view — chosen from curated Unsplash sets that match its category and property
type (beach hut, log cabin, haveli, desert tent, city apartment, treehouse,
pool villa, and so on). See photos_for().
"""
import random
from datetime import date, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import models, reviewing
from .models import utcnow
from .security import hash_password
from .services import confirmation_code, quote

rng = random.Random(42)


def PHOTO(photo_id: str, w: int = 1200, h: int = 800) -> str:
    """A cropped, web-optimised Unsplash image URL."""
    return f"https://images.unsplash.com/{photo_id}?auto=format&fit=crop&w={w}&h={h}&q=80&sat=30&con=12&exp=3"


LIVING_PHOTOS = [
    "photo-1522708323590-d24dbb6b0267", "photo-1560448204-e02f11c3d0e2",
    "photo-1600210492486-724fe5c67fb0", "photo-1493809842364-78817add7ffb",
    "photo-1615873968403-89e068629265", "photo-1618221195710-dd6b41faaea6",
    "photo-1505691938895-1758d7feb511", "photo-1554995207-c18c203602cb",
    "photo-1560448204-603b3fc33ddc", "photo-1501183638710-841dd1904471",
    "photo-1502005229762-cf1b2da7c5d6", "photo-1560185007-cde436f6a4d0",
]
BEDROOM_PHOTOS = [
    "photo-1502672260266-1c1ef2d93688", "photo-1616594039964-ae9021a400a0",
    "photo-1611892440504-42a792e24d32", "photo-1566665797739-1674de7a421a",
    "photo-1540518614846-7eded433c457", "photo-1615874959474-d609969a20ed",
    "photo-1505693416388-ac5ce068fe85", "photo-1522771739844-6a9f6d5f14af",
    "photo-1560185893-a55cbc8c57e8", "photo-1595526114035-0d45ed16cfbf",
]
KITCHEN_PHOTOS = [
    "photo-1556911220-bff31c812dba", "photo-1484154218962-a197022b5858",
    "photo-1600489000022-c2086d79f9d4", "photo-1507089947368-19c1da9775ae",
    "photo-1565538810643-b5bdb714032a",
]

# Exteriors and views matched to the listing category.
CATEGORY_PHOTOS = {
    "Beachfront": {
        "outside": ["photo-1499793983690-e29da59ef1c2", "photo-1566073771259-6a8506099945", "photo-1559827260-dc66d52bef19", "photo-1571003123894-1f0594d2b5d9", "photo-1551882547-ff40c63fe5fa"],
        "view": ["photo-1507525428034-b723cf961d3e", "photo-1473116763249-2faaef81ccda", "photo-1506929562872-bb421503ef21", "photo-1510414842594-a61c69b5ae57", "photo-1505118380757-91f5f5632de0"],
    },
    "Cabins": {
        "outside": ["photo-1449158743715-0a90ebb6d2d8", "photo-1510798831971-661eb04b3739", "photo-1518732714860-b62714ce0c59"],
        "view": ["photo-1441974231531-c6227db76b6e", "photo-1500534314209-a25ddb2bd429", "photo-1472214103451-9374bd1c798e"],
    },
    "Mountain views": {
        "outside": ["photo-1512917774080-9991f1c4c750", "photo-1570129477492-45c003edd2be", "photo-1480074568708-e7b720bb3f09"],
        "view": ["photo-1464822759023-fed622ff2c3b", "photo-1519681393784-d120267933ba", "photo-1493246507139-91e8fad9978e", "photo-1506905925346-21bda4d32df4", "photo-1506744038136-46273834b3fb"],
    },
    "Lakefront": {
        "outside": ["photo-1600596542815-ffad4c1539a9", "photo-1600585154340-be6161a56a0c", "photo-1464146072230-91cabc968266", "photo-1564013799919-ab600027ffc6"],
        "view": ["photo-1476514525535-07fb3b4ae5f1", "photo-1501785888041-af3ef285b470", "photo-1493246507139-91e8fad9978e"],
    },
    "Historical homes": {
        "outside": ["photo-1548013146-72479768bada", "photo-1477587458883-47145ed94245", "photo-1552465011-b4e21bf6e79a", "photo-1430285561322-7808604715df", "photo-1449844908441-8829872d2607", "photo-1464146072230-91cabc968266"],
        "view": ["photo-1524230572899-a752b3835840", "photo-1587474260584-136574528ed5"],
    },
    "Desert": {
        "outside": ["photo-1509316785289-025f5b846b35", "photo-1473580044384-7ba9967e16a0"],
        "view": ["photo-1473580044384-7ba9967e16a0", "photo-1509316785289-025f5b846b35"],
    },
    "Iconic cities": {
        "outside": ["photo-1600596542815-ffad4c1539a9", "photo-1568605114967-8130f3a36994", "photo-1582268611958-ebfd161ef9cf", "photo-1523217582562-09d0def993a6", "photo-1544984243-ec57ea16fe25"],
        "view": ["photo-1502602898657-3e91760cbb34", "photo-1486406146926-c627a92ad1ab"],
    },
    "Countryside": {
        "outside": ["photo-1570129477492-45c003edd2be", "photo-1512917774080-9991f1c4c750", "photo-1518780664697-55e3ad937233", "photo-1480074568708-e7b720bb3f09"],
        "view": ["photo-1500382017468-9049fed747ef", "photo-1441974231531-c6227db76b6e", "photo-1469474968028-56623f02e42e", "photo-1470071459604-3b5ec3a7fe05", "photo-1472214103451-9374bd1c798e"],
    },
    "Amazing pools": {
        "outside": ["photo-1613490493576-7fde63acd811", "photo-1571896349842-33c89424de2d", "photo-1564013799919-ab600027ffc6", "photo-1512917774080-9991f1c4c750"],
        "view": ["photo-1571896349842-33c89424de2d", "photo-1613490493576-7fde63acd811", "photo-1507525428034-b723cf961d3e"],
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
    """Five stable photos: an exterior that matches the category/type (the card
    cover), then living room, bedroom, kitchen and a view."""
    r = random.Random(key)
    cat = CATEGORY_PHOTOS.get(category, CATEGORY_PHOTOS["Countryside"])
    covers = list(dict.fromkeys(TYPE_PHOTOS.get(property_type, []) + cat["outside"]))
    views = [v for v in cat["view"] if v not in covers] or cat["view"]
    return [
        PHOTO(r.choice(covers)),
        PHOTO(r.choice(LIVING_PHOTOS)),
        PHOTO(r.choice(BEDROOM_PHOTOS)),
        PHOTO(r.choice(KITCHEN_PHOTOS)),
        PHOTO(r.choice(views)),
    ]


def AVATAR(key: str) -> str:
    return f"https://i.pravatar.cc/200?u={key}"


AMENITIES = [
    ("Wifi", "wifi"), ("Kitchen", "utensils"), ("Free parking", "car"), ("Air conditioning", "snowflake"),
    ("Pool", "waves"), ("Washer", "washing-machine"), ("TV", "tv"), ("Hot tub", "bath"),
    ("Gym", "dumbbell"), ("BBQ grill", "flame"), ("Fireplace", "flame"), ("Workspace", "laptop"),
    ("Breakfast", "coffee"), ("Pets allowed", "paw-print"), ("Beach access", "umbrella"),
    ("Mountain view", "mountain"), ("Garden", "trees"), ("Smoke alarm", "bell"),
    ("Step-free entry", "accessibility"), ("Wide doorways", "accessibility"),
    ("Accessible bathroom", "accessibility"), ("Elevator", "arrow-up-down"),
]

DEMO_PASSWORD = "Stayly@123"   # every seeded account uses this password (documented in the README)

LANGS = {
    "aarav@stayly.dev": "English, Hindi", "priya@stayly.dev": "English, Hindi, Punjabi",
    "rohan@stayly.dev": "English, Hindi, Marathi", "ananya@stayly.dev": "English, Malayalam, Tamil",
    "guest@stayly.dev": "English", "kabir@stayly.dev": "English, Hindi",
}

NEIGHBOURHOODS = {
    "Goa": ["Calangute", "Anjuna", "Candolim"], "Varkala": ["Cliff Road", "Odayam"],
    "Gokarna": ["Om Beach", "Kudle Beach"], "Manali": ["Old Manali", "Vashisht"],
    "Kasol": ["Chalal", "Manikaran Road"], "Mussoorie": ["Landour", "Mall Road"],
    "Udaipur": ["Lake Pichola", "Fateh Sagar"], "Jaipur": ["Old City", "C-Scheme"],
    "Jaisalmer": ["Fort Area", "Sam Dunes"], "Mumbai": ["Bandra West", "Colaba", "Juhu"],
    "Bengaluru": ["Indiranagar", "Koramangala"], "Delhi": ["Hauz Khas", "Connaught Place"],
    "Munnar": ["Chithirapuram", "Top Station Road"], "Coorg": ["Madikeri", "Virajpet"],
    "Alleppey": ["Punnamada", "Mullakkal"], "Rishikesh": ["Tapovan", "Laxman Jhula"],
}

HOUSE_RULES = [
    "No loud music after 10 pm. Please respect our neighbours.\nNo smoking indoors.\nRemove shoes inside the house.",
    "Quiet hours from 10 pm to 7 am.\nVisitors must be registered with the host.\nTake care of the furniture and plants.",
    "Please keep common areas tidy.\nNo parties or events.\nSwitch off lights and AC when you leave.",
]
SAFETY_NOTES = [
    "Smoke alarm and first-aid kit available. Fire extinguisher in the kitchen.",
    "Carbon monoxide alarm installed. Emergency numbers are on the fridge.",
    "Security cameras cover the entrance only. Property has a private gate.",
]
CAPTIONS = ["Exterior", "Living room", "Bedroom", "Kitchen", "View"]
HOST_REVIEW_TEXTS = [
    "Wonderful guests - communicative, respectful and left the place spotless. Welcome back any time!",
    "Easy to host. They followed the house rules and were great with our neighbours.",
    "Lovely people. Check-in and check-out were smooth and everything was left in perfect order.",
    "Clear communication from start to finish. Would happily host again.",
]
HOST_REPLIES = [
    "Thank you so much for the kind words - it was a pleasure hosting you!",
    "Glad you enjoyed it! Hope to welcome you back soon.",
    "Thanks for staying with us and for the thoughtful feedback.",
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


def _sleeping(bedrooms: int, beds: int) -> list[dict]:
    kinds = ["1 queen bed", "1 king bed", "2 single beds", "1 double bed"]
    rooms = [{"room": f"Bedroom {i + 1}", "beds": rng.choice(kinds)} for i in range(max(bedrooms, 1))]
    if beds > max(bedrooms, 1):
        rooms.append({"room": "Living room", "beds": "1 sofa bed"})
    return rooms


def _clamp(v: int) -> int:
    return max(1, min(5, v))


def seed(db: Session) -> None:
    pw = hash_password(DEMO_PASSWORD)   # same demo password for every seeded account

    # --- amenities
    amenity_objs = [models.Amenity(name=n, icon=i) for n, i in AMENITIES]
    db.add_all(amenity_objs)

    # --- users (is_super here means "consistently great host": it shapes the review scores below;
    #     the actual Superhost badge is computed from the data at the end)
    users = []
    for idx, (name, email, is_host, is_super, bio) in enumerate(USERS):
        users.append(models.User(
            name=name, email=email, is_host=is_host, bio=bio, password_hash=pw, email_verified=True,
            languages=LANGS.get(email, "English"), avatar_url=AVATAR(email),
            joined_at=datetime(2018 + idx % 5, 1 + idx, 10),
        ))
    admin = models.User(
        name="Stayly Admin", email="admin@stayly.dev", is_admin=True, password_hash=pw, email_verified=True,
        bio="Trust & safety team.", avatar_url=AVATAR("admin@stayly.dev"), joined_at=datetime(2018, 1, 1),
    )
    db.add_all(users + [admin])
    db.flush()

    hosts = users[:4]
    host_quality = {u.id: USERS[i][3] for i, u in enumerate(users)}
    guests = users[4:]
    reviewers = users[2:]  # a mix of people leaving reviews

    def make_booking(l, guest, ci, co, n_guests, created_at=None):
        q = quote(l, ci, co, guests=n_guests)
        b = models.Booking(
            listing_id=l.id, guest_id=guest.id, check_in=ci, check_out=co, guests=n_guests,
            nights=q.nights, subtotal=q.subtotal, discount=q.discount, cleaning_fee=q.cleaning_fee,
            extra_fees=q.extra_guest_fee + q.pet_fee, service_fee=q.service_fee, total=q.total,
            status="confirmed", confirmation_code=confirmation_code(),
        )
        if created_at:
            b.created_at = created_at
        db.add(b)
        db.flush()
        return b

    # --- listings: the count per place follows its neighbourhoods, so result sizes vary naturally
    listings: list[models.Listing] = []
    for city, state, lat, lng, host_i, category, (lo, hi) in PLACES:
        count = len(NEIGHBOURHOODS[city]) + rng.randint(1, 3)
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
            base = {"Wifi", "Kitchen", "Smoke alarm"}
            access = ["Step-free entry", "Wide doorways", "Accessible bathroom", "Elevator"]
            extra = rng.sample([a.name for a in amenity_objs if a.name not in base and a.name not in access],
                               k=rng.randint(4, 9))
            if rng.random() < 0.3:
                extra += rng.sample(access, k=rng.randint(1, 3))
            names = base | set(extra)
            pets = "Pets allowed" in names
            room_type = "private_room" if ptype == "Homestay" and rng.random() < 0.5 else "entire_home"
            beds = bedrooms + rng.choice([0, 1])
            l = models.Listing(
                host_id=hosts[host_i].id,
                title=f"{adj} {ptype} in {city}",
                description=desc, property_type=ptype, room_type=room_type, category=category,
                city=city, neighbourhood=rng.choice(NEIGHBOURHOODS[city]), state=state, country="India",
                latitude=lat, longitude=lng,
                price_per_night=price, cleaning_fee=rng.choice([300, 500, 800, 1000, 1500]),
                weekend_price=round(price * 1.2 / 100) * 100 if rng.random() < 0.4 else None,
                weekly_discount_pct=rng.choice([0, 5, 10]), monthly_discount_pct=rng.choice([0, 15, 20]),
                extra_guest_fee=rng.choice([0, 0, 500]), pet_fee=rng.choice([300, 500]) if pets else 0,
                max_guests=max_guests, bedrooms=bedrooms, beds=beds,
                bathrooms=max(1, bedrooms - rng.choice([0, 1])), sleeping_arrangements=_sleeping(bedrooms, beds),
                house_rules=rng.choice(HOUSE_RULES), safety_notes=rng.choice(SAFETY_NOTES),
                check_in_time=rng.choice(["14:00", "15:00", "16:00"]), check_out_time=rng.choice(["10:00", "11:00", "12:00"]),
                pets_allowed=pets, smoking_allowed=False, events_allowed=rng.random() < 0.1,
                self_check_in=rng.random() < 0.4, cancellation_policy=rng.choice(["flexible", "flexible", "moderate", "strict"]),
                min_nights=rng.choice([1, 1, 2]), max_nights=rng.choice([30, 60, 90]),
                advance_notice_days=rng.choice([0, 0, 1]),
                created_at=utcnow() - timedelta(days=rng.randint(5, 400)),
            )
            if l.extra_guest_fee:
                l.extra_guest_after = max(1, max_guests - 2)
            l.images = [models.ListingImage(url=url, position=k, caption=CAPTIONS[k] if k < len(CAPTIONS) else "")
                        for k, url in enumerate(photos_for(category, ptype, key))]
            l.amenities = [a for a in amenity_objs if a.name in names]
            listings.append(l)
    db.add_all(listings)
    db.flush()

    # --- bookings (past stays, current, and upcoming) + double-blind reviews published on both sides
    today = date.today()
    for l in listings:
        good = host_quality[l.host_id]
        weights = [0, 2, 10] if good else [1, 4, 8]
        cursor = today - timedelta(days=rng.randint(40, 200))
        for _ in range(rng.randint(2, 5)):
            guest = rng.choice([g for g in users if g.id != l.host_id])
            nights = rng.randint(2, 6)
            ci = cursor
            co = ci + timedelta(days=nights)
            if co >= today - timedelta(days=2):
                break
            b = make_booking(l, guest, ci, co, min(l.max_guests, rng.randint(1, 4)),
                             created_at=datetime.combine(ci - timedelta(days=rng.randint(5, 30)), datetime.min.time()))
            if rng.random() < 0.85:
                rating = rng.choices([3, 4, 5], weights=weights)[0]
                posted = datetime.combine(co + timedelta(days=1), datetime.min.time())
                cats = {k: _clamp(rating + rng.choice([-1, 0, 0, 0, 0, 0])) for k in reviewing.CATEGORY_KEYS}
                rev = models.Review(
                    listing_id=l.id, user_id=guest.id, booking_id=b.id, author_role="guest", rating=rating,
                    comment=rng.choice(REVIEW_TEXTS), created_at=posted, published_at=posted, **cats,
                )
                if rng.random() < 0.3:
                    rev.host_reply, rev.host_reply_at = rng.choice(HOST_REPLIES), posted + timedelta(days=1)
                db.add(rev)
                if rng.random() < 0.6:   # the host reviewed the guest too
                    db.add(models.Review(
                        listing_id=l.id, user_id=l.host_id, booking_id=b.id, author_role="host",
                        rating=rng.choices([4, 5], weights=[1, 4])[0], comment=rng.choice(HOST_REVIEW_TEXTS),
                        created_at=posted, published_at=posted))
            cursor = co + timedelta(days=rng.randint(3, 20))

        # a few upcoming bookings block dates on the calendar
        if rng.random() < 0.75:
            start = today + timedelta(days=rng.randint(7, 60))
            for _ in range(rng.randint(1, 2)):
                nights = rng.randint(2, 5)
                guest = rng.choice([g for g in users if g.id != l.host_id])
                make_booking(l, guest, start, start + timedelta(days=nights), min(l.max_guests, 2))
                start += timedelta(days=nights + rng.randint(5, 25))

        # host calendar: a blocked stretch and a festive-season price bump, well after existing bookings
        if rng.random() < 0.35:
            b0 = today + timedelta(days=rng.randint(120, 160))
            for k in range(rng.randint(2, 4)):
                db.add(models.CalendarDay(listing_id=l.id, day=b0 + timedelta(days=k), blocked=True))
            p0 = today + timedelta(days=rng.randint(170, 200))
            for k in range(4):
                db.add(models.CalendarDay(listing_id=l.id, day=p0 + timedelta(days=k), price=round(l.price_per_night * 1.5 / 100) * 100))

    # --- demo guest: a stay that just ended (so both sides can leave a review) and an upcoming trip
    demo = guests[0]
    demo_listings = [l for l in listings if l.host_id != demo.id][:2]
    past_l, up_l = demo_listings
    make_booking(past_l, demo, today - timedelta(days=7), today - timedelta(days=3), 2)
    make_booking(up_l, demo, today + timedelta(days=90), today + timedelta(days=94), 2)

    # --- demo conversation (host has replied; one reply is still unread by the guest)
    host_of_past = db.get(models.User, past_l.host_id)
    conv = models.Conversation(listing_id=past_l.id, guest_id=demo.id, host_id=host_of_past.id)
    db.add(conv)
    db.flush()
    t0 = utcnow() - timedelta(days=12)
    thread = [
        (demo.id, "Hi! Is early check-in possible? We land around 11 am.", True),
        (host_of_past.id, "Hello! Yes, we can usually arrange it - I'll keep the place ready from noon.", True),
        (demo.id, "That would be perfect, thank you!", True),
        (host_of_past.id, "Anytime. Message me if you need restaurant recommendations nearby.", False),
    ]
    for i, (sender, body, read) in enumerate(thread):
        ts = t0 + timedelta(hours=i * 3)
        db.add(models.Message(conversation_id=conv.id, sender_id=sender, body=body, created_at=ts,
                              read_at=ts + timedelta(minutes=20) if read else None))
        conv.last_message_at = ts

    # --- wishlists
    favs = models.Wishlist(user_id=demo.id, name="Favorites")
    goa = models.Wishlist(user_id=demo.id, name="Goa weekend", shared=True)
    db.add_all([favs, goa])
    db.flush()
    for l in listings[:2]:
        db.add(models.WishlistItem(wishlist_id=favs.id, listing_id=l.id))
    for l in [x for x in listings if x.city == "Goa"][:3]:
        db.add(models.WishlistItem(wishlist_id=goa.id, listing_id=l.id))

    # --- notifications + one open report for the admin console
    db.add(models.Notification(user_id=demo.id, kind="account", title="Welcome to Stayly",
                               body="Your stay just ended - leave a review within 14 days.", link="/trips"))
    db.add(models.Notification(user_id=host_of_past.id, kind="review", title="Demo Guest is waiting for your review",
                               body="Reviews are revealed together once you both submit.", link="/host"))
    db.add(models.Report(reporter_id=guests[1].id, kind="listing", target_id=listings[5].id, reason="Misleading photos",
                         details="The photos don't match the property when we visited."))

    db.commit()

    # --- Superhost badges are computed from ratings, completed stays and response rate
    for h in hosts:
        reviewing.evaluate_superhost(db, h)
    db.commit()


def align_geolocations(db: Session) -> None:
    """Snap seeded listings onto the city named in their description (no random offset)."""
    centres = {city: (lat, lng) for city, _, lat, lng, *_ in PLACES}
    for l in db.scalars(select(models.Listing)).all():
        centre = centres.get(l.city)
        if not centre or f"main sights of {l.city}" not in (l.description or ""):
            continue
        if abs(l.latitude - centre[0]) <= 0.06 and abs(l.longitude - centre[1]) <= 0.06:
            l.latitude, l.longitude = centre
    db.commit()
