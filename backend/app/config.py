"""Runtime configuration (all overridable with environment variables)."""
import logging
import os
import secrets

log = logging.getLogger("stayly")

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _load_dotenv(path: str) -> None:
    """Minimal .env reader (KEY=value lines, # comments, optional quotes). Real environment variables win,
    so `export JWT_SECRET=...` or a hosting dashboard always overrides the file. No extra dependency."""
    try:
        with open(path, encoding="utf-8") as fh:
            for raw in fh:
                line = raw.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, _, value = line.partition("=")
                key, value = key.strip(), value.strip()
                if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
                    value = value[1:-1]
                os.environ.setdefault(key, value)
    except FileNotFoundError:
        pass


_load_dotenv(os.path.join(BACKEND_DIR, ".env"))

# --- auth -------------------------------------------------------------
_secret = os.environ.get("JWT_SECRET", "")
if not _secret:
    # Fine for local dev; set JWT_SECRET in production or every restart logs everyone out.
    _secret = secrets.token_urlsafe(48)
    log.warning("JWT_SECRET is not set - using a random per-process secret (sessions reset on restart).")
elif len(_secret) < 32 or _secret.lower() in {"change-me", "changeme", "secret"}:
    log.warning("JWT_SECRET is shorter than 32 characters or a placeholder - generate a real one with "
                "`python -c \"import secrets; print(secrets.token_urlsafe(48))\"`.")
JWT_SECRET = _secret
JWT_TTL_DAYS = int(os.environ.get("JWT_TTL_DAYS", "7"))

# Demo mode: return reset / verification tokens in API responses instead of "emailing" them.
EXPOSE_DEV_TOKENS = os.environ.get("EXPOSE_DEV_TOKENS", "0") == "1"

# --- media uploads ----------------------------------------------------
UPLOAD_DIR = os.environ.get("UPLOAD_DIR", os.path.join(BACKEND_DIR, "uploads"))
PUBLIC_BASE_URL = os.environ.get("PUBLIC_BASE_URL", "http://localhost:8000").rstrip("/")
MAX_UPLOAD_BYTES = 5 * 1024 * 1024
# Optional cloud storage. Set both to send uploads to Cloudinary instead of local disk
# (an unsigned upload preset is enough; no secret key is stored in this demo).
CLOUDINARY_CLOUD_NAME = os.environ.get("CLOUDINARY_CLOUD_NAME", "").strip()
CLOUDINARY_UPLOAD_PRESET = os.environ.get("CLOUDINARY_UPLOAD_PRESET", "").strip()
CLOUDINARY_FOLDER = os.environ.get("CLOUDINARY_FOLDER", "stayly").strip()
STORAGE_BACKEND = "cloudinary" if CLOUDINARY_CLOUD_NAME and CLOUDINARY_UPLOAD_PRESET else "local"

# --- business rules ---------------------------------------------------
WELCOME_OFFER_PCT = 10            # % off a guest's very first booking
SERVICE_FEE_RATE = 0.14          # guest service fee, % of discounted subtotal
REVIEW_WINDOW_DAYS = 14          # guests and hosts have 14 days after check-out to review

# Superhost thresholds (Airbnb uses 4.8 / 10 stays / 90% response; relaxed for a small demo dataset)
SUPERHOST_MIN_RATING = 4.7
SUPERHOST_MIN_STAYS = 5
SUPERHOST_MIN_RESPONSE_RATE = 0.9
# Guest favourite: highly rated with enough reviews to be meaningful
GUEST_FAV_MIN_RATING = 4.6
GUEST_FAV_MIN_REVIEWS = 3

CATEGORIES = [
    "Beachfront", "Cabins", "Mountain views", "Lakefront", "Historical homes",
    "Desert", "Iconic cities", "Countryside", "Amazing pools", "Treehouses",
]
PROPERTY_TYPES = [
    "Apartment", "Villa", "Cabin", "Cottage", "Haveli", "Homestay",
    "Houseboat", "Loft", "Treehouse", "Tent", "Chalet", "Beach hut",
]
ROOM_TYPES = ["entire_home", "private_room", "shared_room"]
CANCELLATION_POLICIES = ["flexible", "moderate", "strict"]
# Amenities that count as "accessibility features" in search
ACCESSIBILITY_AMENITIES = ["Step-free entry", "Wide doorways", "Accessible bathroom", "Elevator"]
