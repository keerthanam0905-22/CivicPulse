import requests

def test_http_logins():
    print("=== Verifying HTTP POST /auth/login for all Demo Accounts ===")
    accounts = [
        ("admin@civicpulse.gov", "Admin@123", "admin"),
        ("staff1@civicpulse.gov", "Staff@123", "staff"),
        ("citizen1@example.com", "Citizen@123", "citizen"),
    ]

    for email, password, expected_role in accounts:
        res = requests.post(
            "http://127.0.0.1:8000/auth/login",
            json={"email": email, "password": password}
        )
        assert res.status_code == 200, f"Login failed for {email}: {res.status_code} - {res.text}"
        data = res.json()
        assert "access_token" in data, f"No access token for {email}"
        user = data["user"]
        assert user["email"] == email
        assert user["role"] == expected_role
        token = data["access_token"]
        print(f"[VERIFIED] {email} ({expected_role}) -> HTTP 200 OK | Token: {token[:25]}... (len={len(token)})")

    print("\nALL 3 DEMO ACCOUNTS LOGGED IN SUCCESSFULLY OVER HTTP WITH VALID JWT GENERATION!")

if __name__ == "__main__":
    test_http_logins()
