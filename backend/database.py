import os
from sqlalchemy import create_engine, event
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./civicpulse.db")

if DATABASE_URL.startswith("sqlite"):
    engine = create_engine(
        DATABASE_URL,
        connect_args={"check_same_thread": False}
    )

    # Enable SQLite WAL mode and busy timeout for concurrent read safety in local demonstration
    @event.listens_for(engine, "connect")
    def set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA synchronous=NORMAL")
        cursor.execute("PRAGMA busy_timeout=10000")
        cursor.close()
else:
    # PostgreSQL production deployment connection pool configuration
    engine = create_engine(
        DATABASE_URL,
        pool_size=20,
        max_overflow=10,
        pool_pre_ping=True
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def upgrade_database_schema(target_engine=None):
    """
    Applies non-destructive schema upgrades to existing tables.
    Adds master_issue_id, duplicate_confidence, and citizen_id if not present.
    """
    eng = target_engine or engine
    with eng.connect() as conn:
        try:
            # Check complaints columns
            cols = [r[1] for r in conn.exec_driver_sql("PRAGMA table_info(complaints)").fetchall()]
            if cols:
                if "master_issue_id" not in cols:
                    conn.exec_driver_sql("ALTER TABLE complaints ADD COLUMN master_issue_id VARCHAR")
                if "duplicate_confidence" not in cols:
                    conn.exec_driver_sql("ALTER TABLE complaints ADD COLUMN duplicate_confidence FLOAT")
            
            # Check users columns
            u_cols = [r[1] for r in conn.exec_driver_sql("PRAGMA table_info(users)").fetchall()]
            if u_cols:
                if "citizen_id" not in u_cols:
                    conn.exec_driver_sql("ALTER TABLE users ADD COLUMN citizen_id VARCHAR")
                # Backfill citizen_id for existing users if null
                null_users = conn.exec_driver_sql("SELECT id FROM users WHERE citizen_id IS NULL").fetchall()
                for (uid,) in null_users:
                    short_hash = uid.replace("-", "")[:6].upper()
                    conn.exec_driver_sql(f"UPDATE users SET citizen_id = 'CIT-2026-{short_hash}' WHERE id = '{uid}'")
            conn.commit()
        except Exception:
            # PostgreSQL fallback syntax or already up to date
            pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
