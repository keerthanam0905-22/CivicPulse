from database import SessionLocal
import models
from routers.complaints import get_map_points

def run_tests():
    db = SessionLocal()
    try:
        # Total in DB with coordinates
        total_in_db = db.query(models.Complaint).filter(
            models.Complaint.location_lat.isnot(None),
            models.Complaint.location_lng.isnot(None)
        ).count()
        print(f"Total complaints in DB with valid lat/lng: {total_in_db}")

        # TEST D: All Statuses + All Categories
        points_d = get_map_points(db=db)
        print(f"[TEST D] All Statuses + All Categories -> Returned {len(points_d)} points (expected {total_in_db})")
        assert len(points_d) == total_in_db, f"Expected {total_in_db}, got {len(points_d)}"

        # TEST A: Pending + All Categories
        pending_count = db.query(models.Complaint).filter(
            models.Complaint.location_lat.isnot(None),
            models.Complaint.location_lng.isnot(None),
            models.Complaint.status == models.ComplaintStatus.pending
        ).count()
        points_a = get_map_points(db=db, status="pending")
        print(f"[TEST A] Pending + All Categories -> Returned {len(points_a)} points (expected {pending_count})")
        assert len(points_a) == pending_count, f"Expected {pending_count}, got {len(points_a)}"
        assert all(p.status == models.ComplaintStatus.pending for p in points_a)

        # TEST B: All Statuses + Water Supply
        water_count = db.query(models.Complaint).filter(
            models.Complaint.location_lat.isnot(None),
            models.Complaint.location_lng.isnot(None),
            models.Complaint.category == models.ComplaintCategory.water_supply
        ).count()
        points_b = get_map_points(db=db, category="water_supply")
        print(f"[TEST B] All Statuses + Water Supply -> Returned {len(points_b)} points (expected {water_count})")
        assert len(points_b) == water_count, f"Expected {water_count}, got {len(points_b)}"
        assert all(p.category == models.ComplaintCategory.water_supply for p in points_b)

        # TEST C: Pending + Water Supply
        both_count = db.query(models.Complaint).filter(
            models.Complaint.location_lat.isnot(None),
            models.Complaint.location_lng.isnot(None),
            models.Complaint.status == models.ComplaintStatus.pending,
            models.Complaint.category == models.ComplaintCategory.water_supply
        ).count()
        points_c = get_map_points(db=db, status="pending", category="water_supply")
        print(f"[TEST C] Pending + Water Supply -> Returned {len(points_c)} points (expected {both_count})")
        assert len(points_c) == both_count, f"Expected {both_count}, got {len(points_c)}"
        assert all(p.status == models.ComplaintStatus.pending and p.category == models.ComplaintCategory.water_supply for p in points_c)

        # Additional Category: Roads & Infrastructure (road_damage)
        roads_count = db.query(models.Complaint).filter(
            models.Complaint.location_lat.isnot(None),
            models.Complaint.location_lng.isnot(None),
            models.Complaint.category == models.ComplaintCategory.road_damage
        ).count()
        points_roads = get_map_points(db=db, category="road_damage")
        print(f"[TEST ROADS] All Statuses + Roads -> Returned {len(points_roads)} points (expected {roads_count})")
        assert len(points_roads) == roads_count

        # Additional Statuses: assigned, in_progress, resolved
        for st in ["assigned", "in_progress", "resolved"]:
            st_count = db.query(models.Complaint).filter(
                models.Complaint.location_lat.isnot(None),
                models.Complaint.location_lng.isnot(None),
                models.Complaint.status == models.ComplaintStatus(st)
            ).count()
            st_points = get_map_points(db=db, status=st)
            print(f"[TEST STATUS: {st}] Returned {len(st_points)} points (expected {st_count})")
            assert len(st_points) == st_count
            assert all(p.status.value == st for p in st_points)

        # Check Schema fields
        first = points_d[0]
        assert hasattr(first, 'id')
        assert hasattr(first, 'complaint_id')
        assert hasattr(first, 'lat')
        assert hasattr(first, 'lng')
        assert hasattr(first, 'status')
        assert hasattr(first, 'category')
        assert hasattr(first, 'title')
        assert hasattr(first, 'priority')
        print(f"Schema verification passed on point #{first.complaint_id} with status={first.status.value}, priority={first.priority.value if first.priority else 'None'}")

        print("\nSUCCESS: ALL MAP FILTER COMBINATIONS A, B, C, D VERIFIED AND MATCH DATABASE PERFECTLY!")
    finally:
        db.close()

if __name__ == "__main__":
    run_tests()
