from fastapi.testclient import TestClient
from main import app
import json

def test_all_apis():
    client = TestClient(app)
    print("=== Testing All CivicPulse FastAPI HTTP Endpoints ===")

    # 1. Root & Health
    r = client.get("/")
    assert r.status_code == 200, f"Root failed: {r.status_code}"
    print("[OK] GET / -> 200")

    r = client.get("/health")
    assert r.status_code == 200, f"Health failed: {r.status_code}"
    print("[OK] GET /health -> 200")

    # 2. Login as Admin
    r = client.post("/auth/login", json={"email": "admin@civicpulse.gov", "password": "Admin@123"})
    assert r.status_code == 200, f"Admin login failed: {r.text}"
    admin_token = r.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    print("[OK] POST /auth/login (Admin) -> 200")

    # 3. Login as Staff
    r = client.post("/auth/login", json={"email": "staff1@civicpulse.gov", "password": "Staff@123"})
    assert r.status_code == 200, f"Staff login failed: {r.text}"
    staff_token = r.json()["access_token"]
    staff_headers = {"Authorization": f"Bearer {staff_token}"}
    print("[OK] POST /auth/login (Staff) -> 200")

    # 4. Login as Citizen
    r = client.post("/auth/login", json={"email": "citizen1@example.com", "password": "Citizen@123"})
    assert r.status_code == 200, f"Citizen login failed: {r.text}"
    citizen_token = r.json()["access_token"]
    citizen_headers = {"Authorization": f"Bearer {citizen_token}"}
    print("[OK] POST /auth/login (Citizen) -> 200")

    # 5. GET /auth/me
    r = client.get("/auth/me", headers=citizen_headers)
    assert r.status_code == 200
    assert r.json()["role"] == "citizen"
    print(f"[OK] GET /auth/me -> 200 (Citizen: {r.json()['full_name']})")

    # 6. GET /departments/
    r = client.get("/departments/", headers=citizen_headers)
    assert r.status_code == 200
    depts = r.json()
    assert len(depts) >= 5
    dept_id = depts[0]["id"]
    print(f"[OK] GET /departments/ -> 200 ({len(depts)} departments)")

    # 7. Submit Complaint as Citizen (with coordinates)
    complaint_payload = {
        "title": "Severe Pothole on 100 Feet Road",
        "description": "Deep dangerous pothole near the signal causing major traffic bottleneck.",
        "category": "road_damage",
        "priority": "high",
        "location_lat": "12.971600",
        "location_lng": "77.594600",
        "location_address": "100 Feet Road, Indiranagar, Bangalore",
    }
    r = client.post("/complaints/", data=complaint_payload, headers=citizen_headers)
    assert r.status_code == 201, f"Complaint creation failed: {r.text}"
    comp = r.json()
    comp_id = comp["id"]
    complaint_code = comp["complaint_id"]
    print(f"[OK] POST /complaints/ -> 201 (Created #{complaint_code})")

    # 8. Submit duplicate complaint near the same location (~40m away)
    dup_payload = {
        "title": "Road crater near Indiranagar signal",
        "description": "Massive pothole at 100ft road junction.",
        "category": "road_damage",
        "priority": "medium",
        "location_lat": "12.971800",
        "location_lng": "77.594800",
        "location_address": "100 Feet Road near junction",
    }
    r = client.post("/complaints/", data=dup_payload, headers=citizen_headers)
    assert r.status_code == 201
    dup_comp = r.json()
    assert dup_comp["is_duplicate"] == True, "Failed to auto-detect duplicate!"
    print(f"[OK] Duplicate detection verified! (#{dup_comp['complaint_id']} marked duplicate of #{dup_comp['duplicate_of']})")

    # 8b. Verify GET /complaints/ pagination & schema
    r = client.get("/complaints/?limit=10", headers=admin_headers)
    assert r.status_code == 200
    comp_list = r.json()
    assert "items" in comp_list and "total" in comp_list, "Missing items or total in /complaints/ response!"
    assert len(comp_list["items"]) > 0
    assert comp_list["total"] >= len(comp_list["items"])
    print(f"[OK] GET /complaints/ -> 200 (Found {comp_list['total']} total complaints, returned {len(comp_list['items'])} items)")

    # 8c. Verify GET /complaints/{id}/updates
    r = client.get(f"/complaints/{comp_id}/updates", headers=admin_headers)
    assert r.status_code == 200
    print(f"[OK] GET /complaints/{comp_id}/updates -> 200")

    # 9. Admin Assigns Complaint to Department & Staff
    r = client.put(f"/complaints/{comp_id}/assign", json={"department_id": dept_id}, headers=admin_headers)
    assert r.status_code == 200, f"Assign failed: {r.text}"
    assert r.json()["status"] == "assigned"
    print(f"[OK] PUT /complaints/{comp_id}/assign -> 200 (Status set to 'assigned', SLA deadline calculated)")

    # 10. Staff Updates Status to In Progress
    r = client.put(f"/complaints/{comp_id}/status", json={"status": "in_progress", "comment": "Dispatched inspection team"}, headers=staff_headers)
    assert r.status_code == 200
    assert r.json()["status"] == "in_progress"
    print(f"[OK] PUT /complaints/{comp_id}/status -> 200 (Status set to 'in_progress')")

    # 11. Upvote Complaint
    r = client.post(f"/complaints/{comp_id}/upvote", headers=citizen_headers)
    assert r.status_code == 200
    assert r.json()["upvotes"] >= 1
    print(f"[OK] POST /complaints/{comp_id}/upvote -> 200 (Upvotes: {r.json()['upvotes']})")

    # 12. GET Map Points
    r = client.get("/complaints/map/points", headers=citizen_headers)
    assert r.status_code == 200
    points = r.json()
    assert len(points) >= 1
    print(f"[OK] GET /complaints/map/points -> 200 ({len(points)} map pins)")

    # 13. Analytics Endpoints
    r = client.get("/analytics/summary", headers=admin_headers)
    assert r.status_code == 200
    summary = r.json()
    print(f"[OK] GET /analytics/summary -> 200 (Total: {summary['total_complaints']}, Resolution Rate: {summary['resolution_rate']}%)")

    r = client.get("/analytics/trends", headers=admin_headers)
    assert r.status_code == 200
    trends = r.json()
    assert len(trends) == 30
    print(f"[OK] GET /analytics/trends -> 200 (30 days trend points)")

    r = client.get("/analytics/sla", headers=admin_headers)
    assert r.status_code == 200
    sla = r.json()
    print(f"[OK] GET /analytics/sla -> 200 (Overdue: {sla['overdue']}, On Track: {sla['on_track']})")

    # 14. User Role Filtering & Department Update (Bug 2 Regression Test)
    r = client.get("/users/?role=staff", headers=admin_headers)
    assert r.status_code == 200
    staff_users = r.json()
    assert all(u["role"] == "staff" for u in staff_users)
    print(f"[OK] GET /users/?role=staff -> 200 ({len(staff_users)} staff users)")

    # Update citizen user to staff with department
    citizen_user = client.get("/auth/me", headers=citizen_headers).json()
    r = client.put(f"/users/{citizen_user['id']}", json={"role": "staff", "department_id": dept_id}, headers=admin_headers)
    assert r.status_code == 200
    updated_u = r.json()
    assert updated_u["role"] == "staff" and updated_u["department_id"] == dept_id
    print(f"[OK] PUT /users/{citizen_user['id']} -> 200 (Role updated to staff, department assigned)")

    # Revert back to citizen
    r = client.put(f"/users/{citizen_user['id']}", json={"role": "citizen"}, headers=admin_headers)
    assert r.status_code == 200
    assert r.json()["role"] == "citizen" and r.json()["department_id"] is None
    print(f"[OK] PUT /users/{citizen_user['id']} -> 200 (Reverted to citizen, department cleared)")

    print("\nALL ADMIN API ENDPOINTS & WORKFLOWS VERIFIED END-TO-END!")

if __name__ == "__main__":
    test_all_apis()
