import requests

def test_admin_portal():
    print("=== Admin Portal Audit Verification ===")
    login = requests.post('http://127.0.0.1:8000/auth/login', json={'email': 'admin@civicpulse.gov', 'password': 'Admin@123'})
    assert login.status_code == 200, f"Login failed: {login.text}"
    token = login.json()['access_token']
    headers = {'Authorization': f'Bearer {token}'}

    # 1. Complaints registry
    r = requests.get('http://127.0.0.1:8000/complaints/?skip=0&limit=10', headers=headers)
    assert r.status_code == 200, f"Status: {r.status_code}"
    data = r.json()
    assert 'items' in data and 'total' in data, f"Mismatch in complaints response: {data.keys()}"
    assert len(data['items']) == 10
    assert data['total'] >= 30
    print(f"[VERIFIED] Complaint Registry: {data['total']} complaints stored in SQLite, pagination working.")

    # 2. Complaint details and updates
    first_id = data['items'][0]['id']
    r_det = requests.get(f'http://127.0.0.1:8000/complaints/{first_id}', headers=headers)
    assert r_det.status_code == 200
    r_upd = requests.get(f'http://127.0.0.1:8000/complaints/{first_id}/updates', headers=headers)
    assert r_upd.status_code == 200
    print(f"[VERIFIED] Complaint Details & Timeline: #{data['items'][0]['complaint_id']} accessible with updates.")

    # 3. User directory and filters
    r_users = requests.get('http://127.0.0.1:8000/users/?role=citizen', headers=headers)
    assert r_users.status_code == 200
    citizens = r_users.json()
    assert len(citizens) >= 10
    assert all(u['role'] == 'citizen' for u in citizens)
    print(f"[VERIFIED] User Management: Role filter working ({len(citizens)} citizens).")

    # 4. Department allocation persistence
    depts = requests.get('http://127.0.0.1:8000/departments/', headers=headers).json()
    test_user = citizens[0]
    dept_to_assign = depts[0]['id']
    r_assign = requests.put(f"http://127.0.0.1:8000/users/{test_user['id']}", json={'role': 'staff', 'department_id': dept_to_assign}, headers=headers)
    assert r_assign.status_code == 200
    assert r_assign.json()['department_id'] == dept_to_assign
    # Revert
    r_revert = requests.put(f"http://127.0.0.1:8000/users/{test_user['id']}", json={'role': 'citizen'}, headers=headers)
    assert r_revert.status_code == 200
    assert r_revert.json()['department_id'] is None
    print(f"[VERIFIED] User Department Allocation: Successfully assigned and persisted in SQLite.")

    # 5. Map points
    r_map = requests.get('http://127.0.0.1:8000/complaints/map/points', headers=headers)
    assert r_map.status_code == 200
    points = r_map.json()
    assert len(points) >= 30
    print(f"[VERIFIED] GIS Map Points: {len(points)} coordinates available for bounds calculation.")

    print("\nALL ADMIN AUDIT REGRESSION CHECKS PASSED PERFECTLY!")

if __name__ == "__main__":
    test_admin_portal()
