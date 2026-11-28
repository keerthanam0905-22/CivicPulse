from database import SessionLocal
import models
import auth
import schemas
from routers.auth import login
from fastapi import HTTPException

def test_logins():
    print("=== Testing CivicPulse Authentication for Demo Accounts ===")
    db = SessionLocal()
    try:
        demo_accounts = [
            ("admin@civicpulse.gov", "Admin@123", models.UserRole.admin),
            ("staff1@civicpulse.gov", "Staff@123", models.UserRole.staff),
            ("citizen1@example.com", "Citizen@123", models.UserRole.citizen),
        ]

        for email, password, expected_role in demo_accounts:
            creds = schemas.UserLogin(email=email, password=password)
            res = login(credentials=creds, db=db)
            
            assert res.access_token is not None, f"No token returned for {email}"
            assert res.token_type == "bearer"
            assert res.user.email == email
            assert res.user.role == expected_role
            
            # Verify JWT decoding
            user_id = auth.verify_token(res.access_token)
            assert user_id == res.user.id, f"Token user ID mismatch for {email}"
            
            print(f"[SUCCESS] {email} ({expected_role.value}) -> Authenticated! JWT token generated: {res.access_token[:30]}...")

        # Test Case-insensitivity and whitespace trimming
        res_case = login(credentials=schemas.UserLogin(email="Admin@civicpulse.gov ", password="Admin@123"), db=db)
        assert res_case.user.role == models.UserRole.admin
        print("[SUCCESS] Case-insensitive & trimmed email login verified successfully!")

        # Negative test: incorrect password
        try:
            login(credentials=schemas.UserLogin(email="admin@civicpulse.gov", password="WrongPassword!"), db=db)
            raise AssertionError("Should have raised HTTPException for wrong password")
        except HTTPException as e:
            assert e.status_code == 401
            print("[SUCCESS] Invalid password correctly rejected with 401 Unauthorized.")

        # Negative test: non-existent email
        try:
            login(credentials=schemas.UserLogin(email="unknown@civicpulse.gov", password="Admin@123"), db=db)
            raise AssertionError("Should have raised HTTPException for unknown user")
        except HTTPException as e:
            assert e.status_code == 401
            print("[SUCCESS] Unknown email correctly rejected with 401 Unauthorized.")

        print("\nALL AUTHENTICATION CHECKS PASSED PERFECTLY!")
    finally:
        db.close()

if __name__ == "__main__":
    test_logins()
