from database import SessionLocal
import models
import schemas
from routers.complaints import list_complaints, get_complaint, get_complaint_updates, get_map_points
from routers.users import list_users, update_user
from auth import get_current_user

def test_admin_portal_direct():
    print("=== Admin Portal Audit Verification (Direct In-Process) ===")
    db = SessionLocal()
    try:
        admin_user = db.query(models.User).filter(models.User.email == 'admin@civicpulse.gov').first()
        assert admin_user is not None, "Admin user must exist"

        # 1. Complaints registry
        complaints_res = list_complaints(db=db, current_user=admin_user, skip=0, limit=10)
        assert len(complaints_res.items) == 10
        assert complaints_res.total >= 30
        print(f"[VERIFIED] Complaint Registry: {complaints_res.total} complaints stored in SQLite, pagination working.")

        # 2. Complaint details and updates
        first_c = complaints_res.items[0]
        c_detail = get_complaint(complaint_id=first_c.id, db=db, current_user=admin_user)
        assert c_detail.id == first_c.id
        c_updates = get_complaint_updates(complaint_id=first_c.id, db=db, current_user=admin_user)
        print(f"[VERIFIED] Complaint Details & Timeline: #{first_c.complaint_id} accessible with {len(c_updates)} updates.")

        # 3. User directory and filters
        citizens = list_users(db=db, current_user=admin_user, role="citizen")
        assert len(citizens) >= 10
        assert all(u.role == models.UserRole.citizen for u in citizens)
        print(f"[VERIFIED] User Management: Role filter working ({len(citizens)} citizens).")

        # 4. Department allocation persistence
        depts = db.query(models.Department).all()
        assert len(depts) > 0
        test_citizen = citizens[0]
        dept_id = depts[0].id
        
        # Assign
        updated = update_user(user_id=test_citizen.id, update_data=schemas.UserUpdate(role=models.UserRole.staff, department_id=dept_id), db=db, current_user=admin_user)
        assert updated.department_id == dept_id
        assert updated.role == models.UserRole.staff

        # Revert
        reverted = update_user(user_id=test_citizen.id, update_data=schemas.UserUpdate(role=models.UserRole.citizen, department_id=None), db=db, current_user=admin_user)
        assert reverted.department_id is None
        assert reverted.role == models.UserRole.citizen
        print(f"[VERIFIED] User Department Allocation: Successfully assigned and persisted in SQLite.")

        # 5. Map points
        map_points = get_map_points(db=db)
        assert len(map_points) >= 30
        print(f"[VERIFIED] GIS Map Points: {len(map_points)} coordinates available for bounds calculation.")

        print("\nALL ADMIN AUDIT REGRESSION CHECKS PASSED PERFECTLY!")
    finally:
        db.close()

if __name__ == "__main__":
    test_admin_portal_direct()
