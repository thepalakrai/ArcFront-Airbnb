
"""Database engine / session setup (SQLite + PostgreSQL)."""

import os
from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker

DB_PATH = os.environ.get(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(
        os.path.dirname(os.path.dirname(__file__)), "airbnb.db"
    ),
)

# Use psycopg 3 for PostgreSQL
if DB_PATH.startswith("postgres://"):
    DB_PATH = DB_PATH.replace("postgres://", "postgresql+psycopg://", 1)
elif DB_PATH.startswith("postgresql://"):
    DB_PATH = DB_PATH.replace("postgresql://", "postgresql+psycopg://", 1)

IS_SQLITE = DB_PATH.startswith("sqlite")

if IS_SQLITE:
    engine = create_engine(
        DB_PATH,
        connect_args={"check_same_thread": False}
    )
else:
    engine = create_engine(
        DB_PATH,
        pool_pre_ping=True
    )


# Enable foreign keys only for SQLite
if IS_SQLITE:
    @event.listens_for(engine, "connect")
    def _enable_fk(dbapi_conn, _):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()


SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    expire_on_commit=False
)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
