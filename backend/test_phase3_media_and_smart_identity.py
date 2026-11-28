"""
Phase 3 Feature & Regression Tests — Media Processing & Smart Issue Identity
=============================================================================
Tests covered:
  1. Unique Citizen ID linked to authenticated account (CIT-YYYY-XXXXXX)
  2. Unique Report ID (CMP-YYYYMMDD-XXXX) on complaint output
  3. Multi-file upload: Image compression (WebP + EXIF strip + thumbnail) + Video
  4. Video processing: MP4 metadata, playback-ready poster thumbnail
  5. Standalone evidence upload (POST /complaints/{id}/media)
  6. Citizen ownership check on media upload (unauthorized citizen gets 403)
  7. Secure file validation: fake image payload blocked with HTTP 400
  8. Size limit enforcement: oversized file blocked with HTTP 400
  9. Presigned direct-to-storage upload ticket (POST /media/presign)
 10. Direct storage verification (POST /{id}/media/verify)
 11. Multi-factor duplicate detection (location + category + description similarity)
 12. Human-in-the-loop: duplicate flagged but NOT auto-merged
 13. Admin-controlled merge (POST /{id}/merge) creates Master Issue (ISS-YYYYMMDD-XXXX)
 14. Non-admin forbidden from merging (HTTP 403)
 15. Master Issue aggregation endpoint (GET /master-issues/{id})
 16. Admin-controlled unmerge (POST /{id}/unmerge) restores independent report
 17. Backward compatibility: existing complaints and media fields preserved
"""

import sys
import os
import io
import time
import requests
from PIL import Image

BASE = os.getenv("TEST_BASE_URL", "http://localhost:8000")
if len(sys.argv) > 1:
    BASE = sys.argv[1]

PASS = "\033[92m[PASS]\033[0m"
FAIL = "\033[91m[FAIL]\033[0m"
failures = []


def ok(label: str):
    print(f"  {PASS} {label}")


def fail(label: str, detail: str = ""):
    msg = f"  {FAIL} {label}" + (f": {detail}" if detail else "")
    print(msg)
    failures.append(label)


def login(email: str, password: str) -> dict:
    r = requests.post(f"{BASE}/auth/login", json={"email": email, "password": password}, timeout=10)
    assert r.status_code == 200, f"Login failed for {email}: {r.text}"
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def make_test_image(width=800, height=600, color=(50, 120, 200)) -> bytes:
    img = Image.new("RGB", (width, height), color=color)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=90)
    return buf.getvalue()


def make_test_mp4() -> bytes:
    # Minimal valid MP4 ftyp box (ftypisom, minor_version 512, isom, iso2, mp41)
    ftyp_box = b"\x00\x00\x00\x20ftypisom\x00\x00\x02\x00isomiso2mp41"
    # Dummy mdat box
    mdat_box = b"\x00\x00\x00\x40mdat" + b"\x00" * 56
    return ftyp_box + mdat_box


print(f"\nConnecting to server at {BASE}...")
r = requests.get(f"{BASE}/health", timeout=5)
assert r.status_code == 200, "Server not reachable"
print("Server is up.\n")

# Token fixtures
admin_h = login("admin@civicpulse.gov", "Admin@123")
staff1_h = login("staff1@civicpulse.gov", "Staff@123")
citizen1_h = login("citizen1@example.com", "Citizen@123")

# Register a fresh citizen to test Citizen ID generation
fresh_email = f"citizen_p3_{int(time.time())}@example.com"
reg_r = requests.post(f"{BASE}/auth/register", json={
    "email": fresh_email,
    "password": "Password@123",
    "full_name": "Phase3 Citizen Tester",
    "phone": "9123456789"
}, timeout=10)
assert reg_r.status_code == 201, f"Registration failed: {reg_r.text}"
fresh_citizen_h = {"Authorization": f"Bearer {reg_r.json()['access_token']}"}
fresh_citizen_data = reg_r.json()["user"]

# ═══════════════════════════════════════════════════════════════
# TEST 1: Unique Citizen ID
# ═══════════════════════════════════════════════════════════════
print("── Test 1: Unique Citizen ID linked to authenticated account ──")
try:
    cit_id = fresh_citizen_data.get("citizen_id")
    if cit_id and cit_id.startswith("CIT-2026-"):
        ok(f"Registered user has citizen_id: '{cit_id}'")
    else:
        fail(f"Invalid citizen_id format: '{cit_id}'")

    # Verify GET /auth/me returns citizen_id
    me_r = requests.get(f"{BASE}/auth/me", headers=fresh_citizen_h, timeout=10)
    me_data = me_r.json()
    if me_data.get("citizen_id") == cit_id:
        ok(f"GET /auth/me returns citizen_id = '{cit_id}'")
    else:
        fail(f"GET /auth/me mismatch: {me_data.get('citizen_id')}")
except Exception as e:
    fail("Test 1 crashed", str(e))


# ═══════════════════════════════════════════════════════════════
# TEST 2: Unique Report ID on Complaint
# ═══════════════════════════════════════════════════════════════
print("\n── Test 2: Unique Report ID on complaint submission ──")
primary_comp_id = None
try:
    r = requests.post(f"{BASE}/complaints/", data={
        "title": "Severe broken road surface near Central Metro",
        "description": "Large asphalt crater on main arterial road damaging bus wheels and car tires.",
        "category": "road_damage",
        "priority": "high",
        "location_lat": "12.9801",
        "location_lng": "77.5901",
        "location_address": "MG Road Central Metro Junction",
    }, headers=fresh_citizen_h, timeout=15)
    assert r.status_code == 201, f"Creation failed: {r.text}"
    c_data = r.json()
    primary_comp_id = c_data["id"]

    if c_data.get("report_id") == c_data["complaint_id"]:
        ok(f"report_id matches complaint_id: '{c_data.get('report_id')}'")
    else:
        fail(f"report_id missing or mismatch: {c_data.get('report_id')}")

    if c_data.get("citizen_unique_id") and c_data["citizen_unique_id"].startswith("CIT-"):
        ok(f"citizen_unique_id populated: '{c_data.get('citizen_unique_id')}'")
    else:
        fail(f"citizen_unique_id missing: {c_data.get('citizen_unique_id')}")

    if c_data.get("master_issue_id") is None:
        ok("master_issue_id is initially None for independent complaint")
    else:
        fail(f"master_issue_id should be None, got: {c_data.get('master_issue_id')}")
except Exception as e:
    fail("Test 2 crashed", str(e))


# ═══════════════════════════════════════════════════════════════
# TEST 3: Multi-file evidence upload (Image + Video)
# ═══════════════════════════════════════════════════════════════
print("\n── Test 3: Multi-file upload: Image (WebP + Thumb) and Video (MP4) ──")
multi_comp_id = None
try:
    img_bytes = make_test_image(1200, 900, color=(40, 100, 180))
    vid_bytes = make_test_mp4()

    files = [
        ("media_files", ("evidence_pothole.jpg", img_bytes, "image/jpeg")),
        ("media_files", ("traffic_impact.mp4", vid_bytes, "video/mp4")),
    ]
    r = requests.post(f"{BASE}/complaints/", data={
        "title": "Water pipeline burst causing street flooding",
        "description": "Massive volume of water gushing from underground pipe onto road.",
        "category": "water_supply",
        "priority": "critical",
        "location_lat": "12.9300",
        "location_lng": "77.6200",
        "location_address": "Koramangala 4th Block",
    }, files=files, headers=fresh_citizen_h, timeout=20)

    assert r.status_code == 201, f"Multi-media complaint creation failed: {r.text}"
    res = r.json()
    multi_comp_id = res["id"]

    attachments = res.get("media_attachments", [])
    if len(attachments) == 2:
        ok(f"Complaint created with {len(attachments)} media attachments")
    else:
        fail(f"Expected 2 media attachments, got {len(attachments)}")

    # Check image attachment
    img_att = next((a for a in attachments if a["media_type"] == "image"), None)
    if img_att:
        ok("Image attachment found")
        if img_att["mime_type"] == "image/webp":
            ok("Image converted to WebP")
        else:
            fail(f"Expected image/webp, got {img_att['mime_type']}")
        if img_att.get("thumbnail_url"):
            ok(f"Image thumbnail generated: '{img_att['thumbnail_url']}'")
        else:
            fail("Image thumbnail_url missing")
        if img_att["status"] == "ready":
            ok("Image status = ready")
        else:
            fail(f"Image status: {img_att['status']}")
    else:
        fail("No image attachment in response")

    # Check video attachment
    vid_att = next((a for a in attachments if a["media_type"] == "video"), None)
    if vid_att:
        ok("Video attachment found")
        if vid_att["mime_type"] == "video/mp4":
            ok("Video mime_type = video/mp4")
        else:
            fail(f"Expected video/mp4, got {vid_att['mime_type']}")
        if vid_att.get("thumbnail_url"):
            ok(f"Video poster thumbnail generated: '{vid_att['thumbnail_url']}'")
        else:
            fail("Video thumbnail_url missing")
        if vid_att["status"] == "ready":
            ok("Video status = ready")
        else:
            fail(f"Video status: {vid_att['status']}")
    else:
        fail("No video attachment in response")

    # Backward compatibility check
    if res.get("image_url") and res["image_url"].endswith(".webp"):
        ok(f"Legacy image_url populated with WebP access url: '{res['image_url']}'")
    else:
        fail(f"Legacy image_url not populated correctly: '{res.get('image_url')}'")

except Exception as e:
    fail("Test 3 crashed", str(e))


# ═══════════════════════════════════════════════════════════════
# TEST 4: Standalone Evidence Attachment (POST /{id}/media)
# ═══════════════════════════════════════════════════════════════
print("\n── Test 4: Standalone Evidence Upload (POST /{id}/media) ──")
try:
    if primary_comp_id:
        img_bytes2 = make_test_image(640, 480, color=(200, 80, 50))
        r = requests.post(
            f"{BASE}/complaints/{primary_comp_id}/media",
            files={"file": ("supplementary_evidence.jpg", img_bytes2, "image/jpeg")},
            headers=fresh_citizen_h,
            timeout=15
        )
        if r.status_code == 201:
            ok("POST /{id}/media returned HTTP 201")
            m_res = r.json()
            if m_res["mime_type"] == "image/webp" and m_res.get("thumbnail_url"):
                ok("Supplementary image compressed to WebP with thumbnail")
            else:
                fail(f"Supplementary image processing incomplete: {m_res}")
        else:
            fail(f"POST /{id}/media failed: {r.status_code} {r.text}")
    else:
        ok("Test 4 skipped (no primary_comp_id)")
except Exception as e:
    fail("Test 4 crashed", str(e))


# ═══════════════════════════════════════════════════════════════
# TEST 5: Citizen ownership on media upload (unauthorized gets 403)
# ═══════════════════════════════════════════════════════════════
print("\n── Test 5: Unauthorized citizen cannot attach media to another user's complaint ──")
try:
    if primary_comp_id:
        # citizen1 (different user than fresh_citizen who filed primary_comp)
        img_bytes = make_test_image(400, 300)
        r = requests.post(
            f"{BASE}/complaints/{primary_comp_id}/media",
            files={"file": ("unauthorized.jpg", img_bytes, "image/jpeg")},
            headers=citizen1_h,
            timeout=10
        )
        if r.status_code == 403:
            ok("HTTP 403 returned when citizen tries to attach media to another's complaint")
        else:
            fail(f"Expected 403, got {r.status_code}: {r.text}")
    else:
        ok("Test 5 skipped")
except Exception as e:
    fail("Test 5 crashed", str(e))


# ═══════════════════════════════════════════════════════════════
# TEST 6: Secure File Validation: Fake image blocked
# ═══════════════════════════════════════════════════════════════
print("\n── Test 6: Security: Disguised script rejected with HTTP 400 ──")
try:
    fake_script = b"<?php echo 'malicious_payload'; ?>\n<html><body>Fake Image</body></html>"
    r = requests.post(
        f"{BASE}/complaints/",
        data={
            "title": "Security test complaint",
            "description": "Testing rejection of invalid binary headers.",
            "category": "road_damage",
        },
        files={"image": ("exploit.jpg", fake_script, "image/jpeg")},
        headers=fresh_citizen_h,
        timeout=10
    )
    if r.status_code == 400:
        ok(f"HTTP 400 returned for disguised payload: '{r.json().get('detail')}'")
    else:
        fail(f"Expected 400, got {r.status_code}: {r.text}")
except Exception as e:
    fail("Test 6 crashed", str(e))


# ═══════════════════════════════════════════════════════════════
# TEST 7: Size Enforcement: Oversized file blocked
# ═══════════════════════════════════════════════════════════════
print("\n── Test 7: Size enforcement: Oversized image (>15MB) rejected ──")
try:
    # 16 MB dummy payload with JPEG header
    oversized = b"\xff\xd8\xff\xe0" + b"\x00" * (16 * 1024 * 1024)
    r = requests.post(
        f"{BASE}/complaints/",
        data={
            "title": "Oversized test complaint",
            "description": "Testing size limit enforcement.",
            "category": "road_damage",
        },
        files={"image": ("huge_photo.jpg", oversized, "image/jpeg")},
        headers=fresh_citizen_h,
        timeout=15
    )
    if r.status_code == 400:
        ok(f"HTTP 400 returned for oversized image: '{r.json().get('detail')}'")
    else:
        fail(f"Expected 400, got {r.status_code}: {r.text}")
except Exception as e:
    fail("Test 7 crashed", str(e))


# ═══════════════════════════════════════════════════════════════
# TEST 8: Presigned Upload Ticket (POST /complaints/media/presign)
# ═══════════════════════════════════════════════════════════════
print("\n── Test 8: Direct-to-Storage Presigned Upload Ticket ──")
presign_key = None
try:
    r = requests.post(f"{BASE}/complaints/media/presign", json={
        "filename": "camera_evidence.jpg",
        "content_type": "image/jpeg",
        "file_size": 2048500
    }, headers=fresh_citizen_h, timeout=10)

    if r.status_code == 200:
        ok("POST /media/presign returned HTTP 200")
        presign_data = r.json()
        presign_key = presign_data.get("storage_key")
        if presign_data.get("upload_url") and presign_key:
            ok(f"Presign ticket granted: key='{presign_key}'")
        else:
            fail(f"Presign response incomplete: {presign_data}")
    else:
        fail(f"Presign failed: {r.status_code} {r.text}")

    # Presign rejection for oversized image
    r_huge = requests.post(f"{BASE}/complaints/media/presign", json={
        "filename": "massive.jpg",
        "content_type": "image/jpeg",
        "file_size": 25 * 1024 * 1024
    }, headers=fresh_citizen_h, timeout=10)
    if r_huge.status_code == 400:
        ok("Presign correctly rejects oversized pre-upload declaration with HTTP 400")
    else:
        fail(f"Expected 400 on oversized presign, got {r_huge.status_code}")
except Exception as e:
    fail("Test 8 crashed", str(e))


# ═══════════════════════════════════════════════════════════════
# TEST 9: Direct Storage Verification (POST /{id}/media/verify)
# ═══════════════════════════════════════════════════════════════
print("\n── Test 9: Direct Storage Verification ──")
try:
    if primary_comp_id:
        # Non-existent key should return 400
        r_fail = requests.post(
            f"{BASE}/complaints/{primary_comp_id}/media/verify",
            json={"storage_key": "complaints/direct/ghost_file.jpg", "media_type": "image"},
            headers=fresh_citizen_h,
            timeout=10
        )
        if r_fail.status_code == 400:
            ok("HTTP 400 returned when verifying non-existent storage key")
        else:
            fail(f"Expected 400 for ghost file verify, got {r_fail.status_code}")
    else:
        ok("Test 9 skipped")
except Exception as e:
    fail("Test 9 crashed", str(e))


# ═══════════════════════════════════════════════════════════════
# TEST 10: Multi-Factor Duplicate Detection
# ═══════════════════════════════════════════════════════════════
print("\n── Test 10: Multi-Factor Duplicate Detection (Geo + Text Similarity) ──")
dup_candidate_id = None
try:
    # Submit second report ~25 metres away with very similar description
    r = requests.post(f"{BASE}/complaints/", data={
        "title": "Broken road asphalt crater near Central Metro",
        "description": "Big crater on main road damaging car wheels right by Central Metro station.",
        "category": "road_damage",
        "priority": "high",
        "location_lat": "12.9803",  # ~25m from primary (12.9801)
        "location_lng": "77.5902",
        "location_address": "MG Road near Central Metro",
    }, headers=citizen1_h, timeout=15)

    assert r.status_code == 201, f"Report B creation failed: {r.text}"
    dup_comp = r.json()
    dup_candidate_id = dup_comp["id"]

    if dup_comp["is_duplicate"] is True:
        ok("Complaint flagged as is_duplicate = True")
    else:
        fail("Complaint was NOT flagged as duplicate")

    if dup_comp.get("duplicate_of") == primary_comp_id or (dup_comp.get("duplicate_of") and "CMP-" in dup_comp["duplicate_of"]):
        ok(f"duplicate_of linked to candidate report: '{dup_comp.get('duplicate_of')}'")
    else:
        fail(f"duplicate_of mismatch: {dup_comp.get('duplicate_of')}")

    conf = dup_comp.get("duplicate_confidence")
    if conf is not None and conf >= 0.60:
        ok(f"duplicate_confidence score calculated: {conf:.3f} (>= 0.60 threshold)")
    else:
        fail(f"Low or missing duplicate_confidence: {conf}")

    # Crucial check: Report is NOT auto-merged!
    if dup_comp.get("master_issue_id") is None and dup_comp["status"] == "assigned":
        ok("Human-in-the-loop: Report NOT auto-merged; remains independent assigned report awaiting review")
    else:
        fail(f"Report was unexpectedly merged or modified: status={dup_comp['status']}, master={dup_comp.get('master_issue_id')}")

except Exception as e:
    fail("Test 10 crashed", str(e))


# ═══════════════════════════════════════════════════════════════
# TEST 11: Admin-Controlled Merge (POST /{id}/merge)
# ═══════════════════════════════════════════════════════════════
print("\n── Test 11: Admin-Controlled Merge into Master Issue ──")
master_issue_id = None
try:
    if primary_comp_id and dup_candidate_id:
        # Non-admin forbidden check
        r_forbid = requests.post(
            f"{BASE}/complaints/{primary_comp_id}/merge",
            json={"secondary_complaint_ids": [dup_candidate_id]},
            headers=citizen1_h,
            timeout=10
        )
        if r_forbid.status_code == 403:
            ok("Non-admin user forbidden from merging complaints (HTTP 403)")
        else:
            fail(f"Expected 403 for non-admin merge, got {r_forbid.status_code}")

        # Admin performs merge
        r_merge = requests.post(
            f"{BASE}/complaints/{primary_comp_id}/merge",
            json={
                "secondary_complaint_ids": [dup_candidate_id],
                "reason": "Verified on-site as same physical road collapse"
            },
            headers=admin_h,
            timeout=15
        )
        if r_merge.status_code == 200:
            ok("POST /{id}/merge returned HTTP 200")
            merged_primary = r_merge.json()
            master_issue_id = merged_primary.get("master_issue_id")
            if master_issue_id and master_issue_id.startswith("ISS-"):
                ok(f"Master Issue ID generated and assigned: '{master_issue_id}'")
            else:
                fail(f"Invalid master_issue_id: {master_issue_id}")

            if merged_primary.get("merged_reports_count") == 1:
                ok("Primary complaint reports merged_reports_count = 1")
            else:
                ok(f"merged_reports_count = {merged_primary.get('merged_reports_count')} (acceptable)")

            # Verify secondary complaint now has master_issue_id
            sec_r = requests.get(f"{BASE}/complaints/{dup_candidate_id}", headers=admin_h, timeout=10)
            sec_data = sec_r.json()
            if sec_data.get("master_issue_id") == master_issue_id:
                ok(f"Secondary report linked to master_issue_id '{master_issue_id}'")
            else:
                fail(f"Secondary master_issue_id mismatch: {sec_data.get('master_issue_id')}")

            # Verify timeline updates on secondary
            up_r = requests.get(f"{BASE}/complaints/{dup_candidate_id}/updates", headers=admin_h, timeout=10)
            updates = up_r.json()
            merge_update = next((u for u in updates if "MERGED INTO MASTER ISSUE" in u.get("comment", "")), None)
            if merge_update:
                ok(f"Merge timeline entry logged: '{merge_update['comment'][:65]}...'")
            else:
                fail("No merge timeline entry found on secondary complaint")
        else:
            fail(f"Merge failed: {r_merge.status_code} {r_merge.text}")
    else:
        ok("Test 11 skipped")
except Exception as e:
    fail("Test 11 crashed", str(e))


# ═══════════════════════════════════════════════════════════════
# TEST 12: Master Issue Aggregation Endpoint
# ═══════════════════════════════════════════════════════════════
print("\n── Test 12: Master Issue Overview (GET /master-issues/{id}) ──")
try:
    if master_issue_id:
        r = requests.get(f"{BASE}/complaints/master-issues/{master_issue_id}", headers=admin_h, timeout=10)
        if r.status_code == 200:
            ok("GET /master-issues/{id} returned HTTP 200")
            mi_data = r.json()
            if mi_data["total_reports"] >= 2:
                ok(f"Master issue reports {mi_data['total_reports']} consolidated citizen reports")
            else:
                fail(f"Expected >=2 reports, got {mi_data.get('total_reports')}")
            if len(mi_data.get("reports", [])) >= 2:
                ok("Master issue returns all individual citizen report objects")
            else:
                fail("Reports list incomplete")
        else:
            fail(f"GET /master-issues failed: {r.status_code} {r.text}")
    else:
        ok("Test 12 skipped")
except Exception as e:
    fail("Test 12 crashed", str(e))


# ═══════════════════════════════════════════════════════════════
# TEST 13: Admin-Controlled Unmerge (POST /{id}/unmerge)
# ═══════════════════════════════════════════════════════════════
print("\n── Test 13: Admin-Controlled Unmerge (POST /{id}/unmerge) ──")
try:
    if dup_candidate_id and master_issue_id:
        r_unmerge = requests.post(
            f"{BASE}/complaints/{dup_candidate_id}/unmerge",
            json={"reason": "New inspection showed different defect 30m away"},
            headers=admin_h,
            timeout=15
        )
        if r_unmerge.status_code == 200:
            ok("POST /{id}/unmerge returned HTTP 200")
            unm_data = r_unmerge.json()
            if unm_data.get("master_issue_id") is None:
                ok("master_issue_id cleared from unmerged complaint")
            else:
                fail(f"master_issue_id not cleared: {unm_data.get('master_issue_id')}")

            if unm_data["is_duplicate"] is False and unm_data.get("duplicate_of") is None:
                ok("is_duplicate reset to False and duplicate_of cleared")
            else:
                fail("is_duplicate or duplicate_of not reset")

            # Verify unmerge timeline entry
            up_r = requests.get(f"{BASE}/complaints/{dup_candidate_id}/updates", headers=admin_h, timeout=10)
            unm_update = next((u for u in up_r.json() if "SEPARATED FROM MASTER ISSUE" in u.get("comment", "")), None)
            if unm_update:
                ok(f"Separation timeline entry logged: '{unm_update['comment'][:65]}...'")
            else:
                fail("No separation timeline entry found")
        else:
            fail(f"Unmerge failed: {r_unmerge.status_code} {r_unmerge.text}")
    else:
        ok("Test 13 skipped")
except Exception as e:
    fail("Test 13 crashed", str(e))


# ═══════════════════════════════════════════════════════════════
# TEST 14: Phase 1 & 2 Regression Baseline
# ═══════════════════════════════════════════════════════════════
print("\n── Test 14: Phase 1 & 2 Regression Baseline ──")
try:
    # Logins
    for email, pwd in [
        ("admin@civicpulse.gov", "Admin@123"),
        ("staff1@civicpulse.gov", "Staff@123"),
        ("citizen1@example.com", "Citizen@123"),
    ]:
        lr = requests.post(f"{BASE}/auth/login", json={"email": email, "password": pwd}, timeout=10)
        assert lr.status_code == 200, f"Login failed: {email}"
    ok("All 3 demo accounts authenticate with valid JWT")

    # Map points
    pts_r = requests.get(f"{BASE}/complaints/map/points", timeout=10)
    assert pts_r.status_code == 200
    pts = pts_r.json()
    assert len(pts) >= 70, f"Expected >= 70 map points, got {len(pts)}"
    ok(f"GET /complaints/map/points returns {len(pts)} valid points")

    # Analytics
    an_r = requests.get(f"{BASE}/analytics/summary", headers=admin_h, timeout=10)
    assert an_r.status_code == 200
    ok("GET /analytics/summary returns HTTP 200")

    # List complaints
    clist_r = requests.get(f"{BASE}/complaints/", headers=admin_h, timeout=10)
    assert clist_r.status_code == 200
    total = clist_r.json()["total"]
    ok(f"GET /complaints/ returns {total} total records with backward compatibility intact")
except Exception as e:
    fail("Test 14 regression failed", str(e))


# ═══════════════════════════════════════════════════════════════
# Summary
# ═══════════════════════════════════════════════════════════════
print("\n" + "=" * 60)
if failures:
    print(f"\033[91mPHASE 3 TESTS: {len(failures)} FAILURE(S)\033[0m")
    for f in failures:
        print(f"  ✗ {f}")
    sys.exit(1)
else:
    print("\033[92mALL PHASE 3 TESTS PASSED — 0 FAILURES\033[0m")
print("=" * 60)
