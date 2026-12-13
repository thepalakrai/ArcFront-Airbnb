"""Site-wide metadata: currency rates (live from frankfurter.dev with a static fallback)."""
import logging
import time

import httpx
from fastapi import APIRouter
from sqlalchemy import func, select

from .. import models, schemas
from ..database import SessionLocal
from ..models import utcnow

router = APIRouter(prefix="/api/meta", tags=["meta"])
log = logging.getLogger("stayly")

# Approximate INR -> X, used when the live provider can't be reached.
FALLBACK_RATES = {
    "INR": 1, "USD": 0.012, "EUR": 0.011, "GBP": 0.0093, "AED": 0.044, "AUD": 0.018, "BRL": 0.065,
    "CAD": 0.0165, "CHF": 0.0105, "CNY": 0.086, "DKK": 0.082, "HKD": 0.093, "IDR": 190, "ILS": 0.045,
    "JPY": 1.78, "KRW": 16.2, "MXN": 0.22, "MYR": 0.053, "NGN": 17.5, "NOK": 0.13, "NZD": 0.0195,
    "PHP": 0.69, "PKR": 3.4, "PLN": 0.047, "SAR": 0.045, "SEK": 0.125, "SGD": 0.016, "THB": 0.42,
    "TRY": 0.38, "TWD": 0.37, "UAH": 0.48, "VND": 300, "ZAR": 0.21,
}
_TTL = 12 * 3600
_cache: dict = {"at": 0.0, "data": None}


def _fetch_live() -> dict[str, float] | None:
    # Fixed host, no user input in the URL -> not an SSRF vector.
    symbols = ",".join(c for c in FALLBACK_RATES if c != "INR")
    try:
        r = httpx.get("https://api.frankfurter.dev/v1/latest", params={"from": "INR", "to": symbols}, timeout=3.0,
                      follow_redirects=True)
        r.raise_for_status()
        rates = {"INR": 1.0, **{k: float(v) for k, v in r.json()["rates"].items()}}
        return rates if len(rates) > 5 else None
    except Exception as e:  # network down, provider changed, bad JSON ...
        log.info("live currency rates unavailable (%s) - using fallback", e)
        return None


@router.get("/cities")
def cities():
    """City centres (from published listings) used to query live OpenStreetMap counts."""
    with SessionLocal() as db:
        rows = db.execute(
            select(models.Listing.city, models.Listing.state,
                   func.avg(models.Listing.latitude), func.avg(models.Listing.longitude))
            .where(models.Listing.status == "published")
            .group_by(models.Listing.city, models.Listing.state)
            .order_by(models.Listing.city)
        ).all()
    return [{"city": c, "state": s, "latitude": round(float(lat), 4), "longitude": round(float(lng), 4)}
            for c, s, lat, lng in rows]


@router.get("/rates", response_model=schemas.RatesOut)
def rates():
    """Display-only conversion rates (all prices are stored and charged in INR)."""
    now = time.time()
    if _cache["data"] is None or now - _cache["at"] > _TTL:
        live = _fetch_live()
        _cache["data"] = (live, "live") if live else (dict(FALLBACK_RATES), "fallback")
        # retry a failed live fetch after 15 minutes rather than 12 hours
        _cache["at"] = now if live else now - _TTL + 900
    data, source = _cache["data"]
    return schemas.RatesOut(rates={**FALLBACK_RATES, **data}, source=source, updated_at=utcnow())
