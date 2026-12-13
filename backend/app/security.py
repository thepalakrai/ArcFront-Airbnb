"""Password hashing (scrypt), JWT access tokens, one-time tokens, TOTP 2FA and a tiny rate limiter.

Only PyJWT is a third-party dependency; hashing and TOTP use the standard library.
"""
import base64
import hashlib
import hmac
import secrets
import struct
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import HTTPException, Request

from . import config

# ---------------------------------------------------------------- passwords
_N, _R, _P = 2**14, 8, 1


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.scrypt(password.encode(), salt=salt, n=_N, r=_R, p=_P, dklen=32)
    return "scrypt${}${}${}${}${}".format(
        _N, _R, _P, base64.b64encode(salt).decode(), base64.b64encode(dk).decode()
    )


def verify_password(password: str, stored: str) -> bool:
    try:
        scheme, n, r, p, salt, dk = stored.split("$")
        if scheme != "scrypt":
            return False
        calc = hashlib.scrypt(
            password.encode(), salt=base64.b64decode(salt), n=int(n), r=int(r), p=int(p), dklen=32
        )
        return hmac.compare_digest(calc, base64.b64decode(dk))
    except Exception:
        return False


def password_problem(password: str) -> str | None:
    """Return a human-readable reason if the password is too weak."""
    if len(password) < 8:
        return "Password must be at least 8 characters"
    if len(password) > 128:
        return "Password is too long"
    if not any(c.isalpha() for c in password) or not any(c.isdigit() for c in password):
        return "Password must contain a letter and a number"
    return None


# ---------------------------------------------------------------- JWT
def password_fingerprint(password_hash: str) -> str:
    """Short, non-reversible tag of the current password hash. Stored in every token so that changing or
    resetting the password invalidates all older sessions (tokens can't otherwise be revoked)."""
    return hashlib.sha256(password_hash.encode()).hexdigest()[:16]


def create_access_token(user_id: int, password_hash: str = "") -> str:
    now = datetime.now(timezone.utc)
    payload = {"sub": str(user_id), "pv": password_fingerprint(password_hash), "iat": now,
               "exp": now + timedelta(days=config.JWT_TTL_DAYS)}
    return jwt.encode(payload, config.JWT_SECRET, algorithm="HS256")


def decode_access_token(token: str) -> tuple[int, str] | None:
    """Return (user_id, password fingerprint) for a valid signature/expiry, else None."""
    try:
        data = jwt.decode(token, config.JWT_SECRET, algorithms=["HS256"])
        return int(data["sub"]), str(data.get("pv", ""))
    except Exception:
        return None


# ---------------------------------------------------------------- one-time tokens (reset / verify)
def new_token() -> tuple[str, str]:
    """Return (raw_token_for_the_user, sha256_hash_to_store)."""
    raw = secrets.token_urlsafe(32)
    return raw, hash_token(raw)


def hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


# ---------------------------------------------------------------- TOTP (RFC 6238, SHA-1, 6 digits, 30s)
def new_totp_secret() -> str:
    return base64.b32encode(secrets.token_bytes(20)).decode().rstrip("=")


def _hotp(secret: str, counter: int) -> str:
    key = base64.b32decode(secret + "=" * (-len(secret) % 8), casefold=True)
    digest = hmac.new(key, struct.pack(">Q", counter), hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code = (struct.unpack(">I", digest[offset:offset + 4])[0] & 0x7FFFFFFF) % 10**6
    return f"{code:06d}"


def totp_now(secret: str, at: float | None = None) -> str:
    return _hotp(secret, int((at or time.time()) // 30))


def verify_totp(secret: str, code: str, window: int = 1) -> bool:
    code = (code or "").strip().replace(" ", "")
    if not (code.isdigit() and len(code) == 6):
        return False
    step = int(time.time() // 30)
    return any(hmac.compare_digest(_hotp(secret, step + d), code) for d in range(-window, window + 1))


def otpauth_uri(secret: str, email: str) -> str:
    return f"otpauth://totp/Stayly:{email}?secret={secret}&issuer=Stayly&digits=6&period=30"


# ---------------------------------------------------------------- rate limiting (in-memory, per process)
class RateLimiter:
    """Sliding-window limiter. Good enough for a single-process demo; use Redis when scaling out."""

    def __init__(self, limit: int, window_s: int):
        self.limit, self.window = limit, window_s
        self.hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str) -> None:
        now = time.monotonic()
        q = self.hits[key]
        while q and now - q[0] > self.window:
            q.popleft()
        if len(q) >= self.limit:
            raise HTTPException(429, "Too many attempts. Please wait a few minutes and try again.")
        q.append(now)

    def reset(self) -> None:
        self.hits.clear()


auth_limiter = RateLimiter(limit=10, window_s=300)


def client_key(request: Request, extra: str = "") -> str:
    host = request.client.host if request.client else "unknown"
    return f"{host}:{extra}"
