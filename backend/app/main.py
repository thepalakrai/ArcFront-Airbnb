"""FastAPI entrypoint."""
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func, inspect, select

from . import config, models, reviewing, services
from .database import Base, SessionLocal, engine
from .routers import (
    admin, auth, bookings, host, listings, messages, meta, notifications, reports, reviews, users, wishlist,
)

logging.basicConfig(level=logging.INFO)


def _check_schema() -> None:
    """There are no migrations yet: fail loudly (instead of with obscure SQL errors) on an old database file."""
    insp = inspect(engine)
    if insp.has_table("users") and "password_hash" not in {c["name"] for c in insp.get_columns("users")}:
        raise RuntimeError(
            "The database file was created by an older version of Stayly. "
            "Delete backend/airbnb.db (it is re-created and re-seeded on start) or point DATABASE_URL at a new file."
        )


@asynccontextmanager
async def lifespan(_: FastAPI):
    _check_schema()
    Base.metadata.create_all(engine)
    os.makedirs(config.UPLOAD_DIR, exist_ok=True)
    with SessionLocal() as db:
        if db.scalar(select(func.count()).select_from(models.User)) == 0:
            from .seed import seed
            seed(db)
        else:
            from .seed import align_geolocations
            align_geolocations(db)
            reviewing.ensure_quarterly_evaluation(db)
        services.backfill_booking_nights(db)   # seed data / pre-guard databases get their night rows
    yield


app = FastAPI(title="Stayly API (Airbnb-style marketplace)", version="2.0.0", lifespan=lifespan)

# Auth is a bearer token in the Authorization header (no cookies), so credentialed CORS isn't needed.
origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "http://localhost:3000").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    # Optional, e.g. CORS_ORIGIN_REGEX='https://my-app-.*\.vercel\.app' for Vercel preview deployments.
    allow_origin_regex=os.environ.get("CORS_ORIGIN_REGEX") or None,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (auth, users, listings, bookings, wishlist, reviews, host, messages, notifications, reports, admin, meta):
    app.include_router(r.router)
app.include_router(wishlist.collections)

# Uploaded listing photos
app.mount("/media", StaticFiles(directory=config.UPLOAD_DIR, check_dir=False), name="media")


@app.get("/api/health")
def health():
    return {"status": "ok"}
