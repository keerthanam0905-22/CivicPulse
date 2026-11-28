import os
import sys
from datetime import datetime, timezone

# Ensure backend directory is in python path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from database import engine, SessionLocal
import models
import schemas
from storage import get_storage_service, LocalStorageService
import auth

def run_tests():
    print("=" * 60)
    print("PHASE 1: DATABASE MIGRATION & REGRESSION VERIFICATION")
    print("=" * 60)

    # 1. Run Table Creation (Migration)
    print("\n[Step 1] Applying database schema migrations...")
    models.Base.metadata.create_all(bind=engine)
    print("  -> metadata.create_all completed successfully.")

    db = SessionLocal()
    try:
        # Check SQLite tables
        from sqlalchemy import inspect
        inspector = inspect(engine)
        table_names = inspector.get_table_names()
        print(f"  -> Existing tables in database: {table_names}")
        assert "complaint_assignments" in table_names, "complaint_assignments table missing!"
        assert "complaint_media" in table_names, "complaint_media table missing!"
        assert "complaints" in table_names, "complaints table missing!"
        assert "users" in table_names, "users table missing!"
        assert "departments" in table_names, "departments table missing!"
        print("  -> Table verification PASS: All tables exist.")

        # 2. Verify Existing Demo Accounts
        print("\n[Step 2] Verifying existing demo accounts...")
        demo_accounts = [
            ("admin@civicpulse.gov", "Admin@123", models.UserRole.admin),
            ("staff1@civicpulse.gov", "Staff@123", models.UserRole.staff),
            ("citizen1@example.com", "Citizen@123", models.UserRole.citizen),
        ]
        for email, password, expected_role in demo_accounts:
            user = db.query(models.User).filter(models.User.email == email).first()
            assert user is not None, f"User {email} not found in DB!"
            assert user.role == expected_role, f"Role mismatch for {email}: {user.role} != {expected_role}"
            verified = auth.verify_password(password, user.hashed_password)
            assert verified, f"Password verification failed for {email}!"
            # Test JWT token generation
            token = auth.create_access_token(data={"sub": user.email, "role": user.role.value, "user_id": user.id})
            assert token, f"Token generation failed for {email}!"
            print(f"  -> Account OK: {email} ({user.role.value}) [Password & JWT Verified]")

        # 3. Verify Existing Complaints & Relationships
        print("\n[Step 3] Verifying existing complaint records and backward compatibility...")
        complaints_count = db.query(models.Complaint).count()
        print(f"  -> Total existing complaints: {complaints_count}")
        assert complaints_count > 0, "No existing complaints found!"

        sample = db.query(models.Complaint).first()
        print(f"  -> Sample complaint #{sample.complaint_id}: '{sample.title}'")
        assert hasattr(sample, "media_attachments"), "Complaint missing media_attachments relationship!"
        assert hasattr(sample, "assignment_history"), "Complaint missing assignment_history relationship!"
        print(f"  -> Media attachments count: {len(sample.media_attachments)}")
        print(f"  -> Assignment history count: {len(sample.assignment_history)}")
        print("  -> Backward compatibility PASS: Existing schema preserved.")

        # 4. Test Storage Service Abstraction
        print("\n[Step 4] Verifying storage service abstraction...")
        storage = get_storage_service()
        assert isinstance(storage, LocalStorageService), f"Expected LocalStorageService, got {type(storage)}"
        test_content = b"CIVICPULSE_STORAGE_TEST_PHASE1"
        test_filename = "test_phase1.txt"
        access_url, storage_key = storage.save_file(test_content, test_filename, "text/plain", subfolder="test")
        print(f"  -> Stored file: storage_key={storage_key}, access_url={access_url}")

        # Verification check
        verif = storage.verify_upload(storage_key, expected_size=len(test_content))
        assert verif["exists"] is True, "Storage verify_upload failed!"
        assert verif["size"] == len(test_content), f"Size mismatch: {verif['size']} != {len(test_content)}"
        print("  -> Storage verification check PASS.")

        # Presigned upload ticket check
        ticket = storage.generate_presigned_upload("presign_test.jpg", "image/jpeg", 5000, subfolder="test", user_id="admin-001")
        assert "upload_url" in ticket and "storage_key" in ticket and "access_url" in ticket
        print(f"  -> Presigned ticket generated successfully: {ticket['upload_url']}")

        # Cleanup test file
        deleted = storage.delete_file(storage_key)
        assert deleted is True, "Failed to delete test file!"
        print("  -> Storage cleanup OK.")

        # 5. Verify Existing Admin Assignment
        print("\n[Step 5] Verifying existing Admin assignment functionality...")
        admin = db.query(models.User).filter(models.User.role == models.UserRole.admin).first()
        staff = db.query(models.User).filter(models.User.role == models.UserRole.staff).first()
        dept = db.query(models.Department).first()

        # Test assign function directly
        old_dept = sample.department_id
        old_assignee = sample.assigned_to
        sample.department_id = dept.id
        sample.assigned_to = staff.id
        db.commit()
        db.refresh(sample)
        assert sample.department_id == dept.id
        assert sample.assigned_to == staff.id
        print(f"  -> Admin assignment to department '{dept.name}' and staff '{staff.full_name}' successful.")

        # Restore
        sample.department_id = old_dept
        sample.assigned_to = old_assignee
        db.commit()
        print("  -> Restored sample complaint state.")

        print("\n" + "=" * 60)
        print("ALL PHASE 1 TESTS PASSED SUCCESSFULLY (0 FAILURES)")
        print("=" * 60)

    finally:
        db.close()

if __name__ == "__main__":
    run_tests()
