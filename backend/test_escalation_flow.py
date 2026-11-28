import os
import requests
from database import SessionLocal
import models

BASE_URL = os.getenv("API_BASE_URL", "http://127.0.0.1:8765")

def test_escalation_workflow():
    print(f"=== Testing Complete CivicPulse Escalation Workflow ({BASE_URL}) ===")
    
    # 1. Login as staff1
    staff_login = requests.post(
        f"{BASE_URL}/auth/login",
        json={"email": "staff1@civicpulse.gov", "password": "Staff@123"}
    )
    assert staff_login.status_code == 200, f"Staff login failed: {staff_login.text}"
    staff_token = staff_login.json()["access_token"]
    staff_user = staff_login.json()["user"]
    staff_headers = {"Authorization": f"Bearer {staff_token}"}
    print(f"[OK] Logged in as Staff: {staff_user['full_name']} ({staff_user['email']})")

    # 2. Find target overdue complaint in staff's department
    db = SessionLocal()
    target = db.query(models.Complaint).filter(
        models.Complaint.complaint_id == "CMP-20261108-0002"
    ).first()
    assert target is not None, "Target complaint CMP-20261108-0002 not found"
    # Reset target escalation status for test repeatability
    target.is_escalated = False
    db.query(models.Escalation).filter(models.Escalation.complaint_id == target.id).delete()
    db.commit()
    target_id = target.id
    target_cid = target.complaint_id
    db.close()
    print(f"[OK] Target overdue complaint identified: #{target_cid} (ID: {target_id})")

    # 3. Test Escalation API
    escalate_payload = {
        "reason": "Specialized Heavy Machinery / Contractor Required",
        "note": "Underground sewer collapse has destabilized the road base. Requires emergency excavator and water board coordination before paving."
    }
    esc_res = requests.post(
        f"{BASE_URL}/complaints/{target_id}/escalate",
        headers=staff_headers,
        json=escalate_payload
    )
    assert esc_res.status_code == 200, f"Escalation failed: {esc_res.status_code} - {esc_res.text}"
    esc_data = esc_res.json()
    assert esc_data["is_escalated"] is True, "Complaint is_escalated was not updated to True"
    assert len(esc_data.get("escalations", [])) > 0, "No escalations returned in response"
    print(f"[OK] HTTP POST /complaints/{target_id}/escalate succeeded! is_escalated=True")

    # 4. Verify Database Persistence
    db = SessionLocal()
    db_complaint = db.query(models.Complaint).filter(models.Complaint.id == target_id).first()
    assert db_complaint.is_escalated is True, "DB column is_escalated is not True"

    db_escalations = db.query(models.Escalation).filter(models.Escalation.complaint_id == target_id).all()
    assert len(db_escalations) >= 1, "No Escalation record found in SQLite"
    latest_esc = db_escalations[0]
    assert latest_esc.staff_id == staff_user["id"], f"Staff ID mismatch: {latest_esc.staff_id} vs {staff_user['id']}"
    assert latest_esc.reason == escalate_payload["reason"]
    assert latest_esc.note == escalate_payload["note"]
    assert latest_esc.created_at is not None
    print(f"[OK] SQLite escalations table verified: Staff={latest_esc.staff.full_name}, Reason='{latest_esc.reason}', Note='{latest_esc.note[:40]}...'")

    # 5. Verify Timeline History & Admin Notification
    timeline_updates = db.query(models.ComplaintUpdate).filter(
        models.ComplaintUpdate.complaint_id == target_id,
        models.ComplaintUpdate.comment.contains("[ESCALATED TO SUPERVISOR]")
    ).all()
    assert len(timeline_updates) >= 1, "Timeline update record missing"
    print(f"[OK] Timeline history preserved: '{timeline_updates[-1].comment}'")

    admin_notifications = db.query(models.Notification).filter(
        models.Notification.title.contains(f"#{target_cid}")
    ).all()
    assert len(admin_notifications) >= 1, "Admin notification was not created"
    print(f"[OK] Admin notification delivered: '{admin_notifications[-1].title}' - '{admin_notifications[-1].message[:60]}...'")
    db.close()

    # 6. Test Duplicate Prevention
    dup_res = requests.post(
        f"{BASE_URL}/complaints/{target_id}/escalate",
        headers=staff_headers,
        json=escalate_payload
    )
    assert dup_res.status_code == 400, f"Expected 400 Bad Request on duplicate escalation, got {dup_res.status_code}"
    print(f"[OK] Accidental duplicate escalation safely rejected with HTTP 400: '{dup_res.json().get('detail')}'")

    # 7. Admin integration: Login as Admin and retrieve escalated complaints
    admin_login = requests.post(
        f"{BASE_URL}/auth/login",
        json={"email": "admin@civicpulse.gov", "password": "Admin@123"}
    )
    assert admin_login.status_code == 200
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    # Query escalated filter
    admin_esc_res = requests.get(
        f"{BASE_URL}/complaints/?is_escalated=true",
        headers=admin_headers
    )
    assert admin_esc_res.status_code == 200
    escalated_items = admin_esc_res.json()["items"]
    assert any(c["id"] == target_id for c in escalated_items), "Escalated complaint not found in Admin escalated list"
    print(f"[OK] Admin complaints API correctly returns escalated complaint (Total escalated: {len(escalated_items)})")

    # Query escalation history endpoint
    esc_history_res = requests.get(
        f"{BASE_URL}/complaints/{target_id}/escalations",
        headers=admin_headers
    )
    assert esc_history_res.status_code == 200
    history = esc_history_res.json()
    assert len(history) >= 1
    assert history[0]["reason"] == escalate_payload["reason"]
    print(f"[OK] GET /complaints/{target_id}/escalations returned {len(history)} escalation records for supervisory audit")

    print("\nALL ESCALATION WORKFLOW TESTS PASSED PERFECTLY!")

if __name__ == "__main__":
    test_escalation_workflow()
