"""FastAPI entrypoint."""
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, select

from . import models
from .database import Base, SessionLocal, engine
from .routers import bookings, host, listings, reviews, users, wishlist


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        if db.scalar(select(func.count()).select_from(models.User)) == 0:
            from .seed import seed
            seed(db)
    yield


app = FastAPI(title="Stayly API (Airbnb-style marketplace)", version="1.0.0", lifespan=lifespan)

origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "http://localhost:3000").split(",")]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=os.environ.get("CORS_ORIGIN_REGEX", r"https://.*\.vercel\.app"),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (listings, bookings, wishlist, reviews, host, users):
    app.include_router(r.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
