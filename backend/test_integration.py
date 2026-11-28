import sys
import json
from database import SessionLocal
import models
import auth
from routers.complaints import haversine_distance

def run_tests():
    db = SessionLocal()
    print("=== CivicPulse Full Backend Integration Test ===")

    # 1. Verify Users & Roles
    users = db.query(models.User).all()
    print(f"[OK] Total Users: {len(users)}")
    roles = {u.role.value for u in users}
    assert "admin" in roles and "staff" in roles and "citizen" in roles, "Missing required roles!"
    print(f"[OK] Roles verified: {roles}")

    # 2. Verify Departments
    depts = db.query(models.Department).all()
    print(f"[OK] Departments: {len(depts)} ({', '.join(d.name for d in depts)})")
    assert len(depts) >= 5, "Expected at least 5 departments"

    # 3. Verify Seed Complaints
    complaints = db.query(models.Complaint).all()
    print(f"[OK] Complaints in DB: {len(complaints)}")
    assert len(complaints) >= 30, "Expected at least 30 complaints"

    # 4. Verify Duplicates & Overdue tracking
    dups = [c for c in complaints if c.is_duplicate]
    print(f"[OK] Pre-seeded duplicate complaints detected: {len(dups)}")

    now = models.datetime.now(models.timezone.utc)
    def to_utc(dt):
        return dt.replace(tzinfo=models.timezone.utc) if dt and dt.tzinfo is None else dt

    overdue = [c for c in complaints if c.sla_deadline and to_utc(c.sla_deadline) < now and c.status not in [models.ComplaintStatus.resolved, models.ComplaintStatus.closed]]
    print(f"[OK] Overdue SLA complaints detected: {len(overdue)}")

    # 5. Verify Authentication Hash & Token Generation
    admin_user = db.query(models.User).filter(models.User.email == "admin@civicpulse.gov").first()
    assert admin_user is not None, "Admin user not found!"
    assert auth.verify_password("Admin@123", admin_user.hashed_password), "Admin password verification failed!"
    token = auth.create_access_token({"sub": admin_user.id})
    user_id = auth.verify_token(token)
    assert user_id == admin_user.id, "Token verification failed!"
    print(f"[OK] Auth JWT & bcrypt hashing verified successfully")

    # 6. Verify Distance & Proximity Detection
    # Coordinates in Bangalore: 12.9716, 77.5946 and 12.9720, 77.5950 (~60m apart)
    dist = haversine_distance(12.9716, 77.5946, 12.9720, 77.5950)
    print(f"[OK] Haversine distance test: {dist:.1f} meters (<= 100m proximity threshold: {dist <= 100})")
    assert dist <= 100, "Haversine distance calculation error"

    db.close()
    print("\nALL 6 CORE SYSTEM INTEGRATION CHECKS PASSED PERFECTLY!")

if __name__ == "__main__":
    run_tests()
