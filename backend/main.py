from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os

from database import engine, SessionLocal, upgrade_database_schema
import models
from routers import auth as auth_router
from routers import complaints as complaints_router
from routers import users as users_router
from routers import analytics as analytics_router

# Create uploads directory if not exists
os.makedirs("uploads", exist_ok=True)

app = FastAPI(
    title="CivicPulse API",
    description="Intelligent Civic Complaint Management Platform",
    version="1.0.0",
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Static files for uploads
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

# Routers
app.include_router(auth_router.router)
app.include_router(complaints_router.router)
app.include_router(users_router.router)
app.include_router(analytics_router.router)


@app.on_event("startup")
async def startup_event():
    # Create all tables
    models.Base.metadata.create_all(bind=engine)
    upgrade_database_schema(engine)

    # Seed database
    from seed import seed_database
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()


@app.get("/")
def root():
    return {
        "message": "CivicPulse API is running",
        "version": "1.0.0",
        "docs": "/docs",
    }


@app.get("/health")
def health():
    return {"status": "healthy"}
