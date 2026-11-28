import uuid
import random
from datetime import datetime, timezone, timedelta
from sqlalchemy.orm import Session
import models
import auth


def seed_database(db: Session):
    """Seed the database with initial data if empty."""
    if db.query(models.User).count() > 0:
        return  # Already seeded

    # ── Departments ──────────────────────────────────────────────────────────
    departments_data = [
        {"name": "Roads & Infrastructure", "description": "Manages road repairs, potholes, bridges", "head_name": "Rajesh Kumar", "sla_days": 7},
        {"name": "Water & Sanitation", "description": "Water supply and sewage management", "head_name": "Priya Sharma", "sla_days": 5},
        {"name": "Electricity", "description": "Street lights and power supply", "head_name": "Anil Gupta", "sla_days": 3},
        {"name": "Parks & Recreation", "description": "Public parks and recreational facilities", "head_name": "Sunita Rao", "sla_days": 10},
        {"name": "Public Safety", "description": "Public safety, policing support, animal control", "head_name": "Vikram Singh", "sla_days": 2},
    ]

    departments = []
    for d in departments_data:
        dept = models.Department(
            id=str(uuid.uuid4()),
            name=d["name"],
            description=d["description"],
            head_name=d["head_name"],
            sla_days=d["sla_days"],
            created_at=datetime.now(timezone.utc),
        )
        db.add(dept)
        departments.append(dept)
    db.flush()

    # ── Admin user ───────────────────────────────────────────────────────────
    admin = models.User(
        id=str(uuid.uuid4()),
        email="admin@civicpulse.gov",
        hashed_password=auth.get_password_hash("Admin@123"),
        full_name="System Administrator",
        role=models.UserRole.admin,
        phone="9000000001",
        is_active=True,
        created_at=datetime.now(timezone.utc),
    )
    db.add(admin)

    # ── Staff users ──────────────────────────────────────────────────────────
    staff_data = [
        {"email": "staff1@civicpulse.gov", "name": "Ramesh Nair", "dept": departments[0]},
        {"email": "staff2@civicpulse.gov", "name": "Deepa Menon", "dept": departments[1]},
        {"email": "staff3@civicpulse.gov", "name": "Kiran Patel", "dept": departments[2]},
    ]
    staff_users = []
    for s in staff_data:
        user = models.User(
            id=str(uuid.uuid4()),
            email=s["email"],
            hashed_password=auth.get_password_hash("Staff@123"),
            full_name=s["name"],
            role=models.UserRole.staff,
            department_id=s["dept"].id,
            phone="9000000010",
            is_active=True,
            created_at=datetime.now(timezone.utc),
        )
        db.add(user)
        staff_users.append(user)

    # ── Citizens ─────────────────────────────────────────────────────────────
    citizen_names = [
        "Ananya Krishnan", "Rohit Verma", "Meera Pillai", "Suresh Reddy",
        "Kavita Joshi", "Arjun Nambiar", "Pooja Iyer", "Dinesh Babu",
        "Leela Pande", "Farhan Khan",
    ]
    citizens = []
    for i, name in enumerate(citizen_names, start=1):
        c = models.User(
            id=str(uuid.uuid4()),
            email=f"citizen{i}@example.com",
            hashed_password=auth.get_password_hash("Citizen@123"),
            full_name=name,
            role=models.UserRole.citizen,
            phone=f"98765{i:05d}",
            is_active=True,
            created_at=datetime.now(timezone.utc) - timedelta(days=random.randint(10, 60)),
        )
        db.add(c)
        citizens.append(c)

    db.flush()

    # ── Complaints ───────────────────────────────────────────────────────────
    # Bangalore coordinates with variance
    base_lat, base_lng = 12.9716, 77.5946

    def blr(dlat=0.0, dlng=0.0):
        return base_lat + dlat, base_lng + dlng

    now = datetime.now(timezone.utc)

    complaints_data = [
        # Roads
        {"title": "Large pothole on MG Road near Brigade Junction",
         "desc": "A very large pothole has formed causing accidents. Multiple vehicles have been damaged.",
         "cat": models.ComplaintCategory.road_damage, "pri": models.ComplaintPriority.high,
         "status": models.ComplaintStatus.resolved, "dept": departments[0],
         "lat_lng": blr(0.01, 0.02), "days_ago": 55, "resolved_days_ago": 40,
         "staff": staff_users[0]},

        {"title": "Road cave-in near Indiranagar metro station",
         "desc": "A section of road has completely caved in. Very dangerous for motorists.",
         "cat": models.ComplaintCategory.road_damage, "pri": models.ComplaintPriority.critical,
         "status": models.ComplaintStatus.in_progress, "dept": departments[0],
         "lat_lng": blr(0.03, -0.01), "days_ago": 20,
         "staff": staff_users[0]},

        {"title": "Street lights not working on Koramangala 5th Block",
         "desc": "Street lights have been off for 2 weeks creating unsafe conditions at night.",
         "cat": models.ComplaintCategory.electricity, "pri": models.ComplaintPriority.medium,
         "status": models.ComplaintStatus.assigned, "dept": departments[2],
         "lat_lng": blr(-0.02, 0.03), "days_ago": 15,
         "staff": staff_users[2]},

        {"title": "Water pipe burst on 100 Feet Road Indiranagar",
         "desc": "Major water pipe burst flooding the road and wasting thousands of litres.",
         "cat": models.ComplaintCategory.water_supply, "pri": models.ComplaintPriority.critical,
         "status": models.ComplaintStatus.resolved, "dept": departments[1],
         "lat_lng": blr(0.04, 0.01), "days_ago": 45, "resolved_days_ago": 42,
         "staff": staff_users[1]},

        {"title": "Garbage not collected for 10 days in HSR Layout",
         "desc": "Garbage collection has stopped completely. Foul smell and health hazard.",
         "cat": models.ComplaintCategory.sanitation, "pri": models.ComplaintPriority.high,
         "status": models.ComplaintStatus.closed, "dept": departments[1],
         "lat_lng": blr(-0.05, -0.02), "days_ago": 50, "resolved_days_ago": 45,
         "staff": staff_users[1]},

        {"title": "Stray dogs attacking children near park",
         "desc": "Pack of stray dogs near the park have been attacking children and adults.",
         "cat": models.ComplaintCategory.animal_control, "pri": models.ComplaintPriority.high,
         "status": models.ComplaintStatus.in_progress, "dept": departments[4],
         "lat_lng": blr(0.02, 0.05), "days_ago": 10,
         "staff": None},

        {"title": "Illegal construction blocking public footpath",
         "desc": "A builder has illegally encroached on the public footpath with construction material.",
         "cat": models.ComplaintCategory.illegal_construction, "pri": models.ComplaintPriority.medium,
         "status": models.ComplaintStatus.pending, "dept": None,
         "lat_lng": blr(-0.01, 0.04), "days_ago": 5,
         "staff": None},

        {"title": "Park benches broken in Cubbon Park",
         "desc": "Multiple park benches are broken and pose safety risk to elderly visitors.",
         "cat": models.ComplaintCategory.parks_recreation, "pri": models.ComplaintPriority.low,
         "status": models.ComplaintStatus.assigned, "dept": departments[3],
         "lat_lng": blr(0.06, -0.03), "days_ago": 12,
         "staff": None},

        {"title": "Noise pollution from bar at night in Whitefield",
         "desc": "A bar is playing loud music past midnight every night disturbing residents.",
         "cat": models.ComplaintCategory.noise_complaint, "pri": models.ComplaintPriority.medium,
         "status": models.ComplaintStatus.pending, "dept": None,
         "lat_lng": blr(-0.03, 0.08), "days_ago": 3,
         "staff": None},

        {"title": "No water supply for 3 days in JP Nagar",
         "desc": "Entire JP Nagar sector has no water supply for 3 days. Residents struggling.",
         "cat": models.ComplaintCategory.water_supply, "pri": models.ComplaintPriority.critical,
         "status": models.ComplaintStatus.in_progress, "dept": departments[1],
         "lat_lng": blr(-0.07, -0.04), "days_ago": 8,
         "staff": staff_users[1]},

        {"title": "Pothole on Sarjapur Road",
         "desc": "Deep potholes on Sarjapur road causing accidents during rain.",
         "cat": models.ComplaintCategory.road_damage, "pri": models.ComplaintPriority.high,
         "status": models.ComplaintStatus.pending, "dept": None,
         "lat_lng": blr(0.08, 0.06), "days_ago": 7,
         "staff": None},

        {"title": "Electricity fluctuation in Jayanagar",
         "desc": "Constant voltage fluctuations burning household appliances.",
         "cat": models.ComplaintCategory.electricity, "pri": models.ComplaintPriority.medium,
         "status": models.ComplaintStatus.resolved, "dept": departments[2],
         "lat_lng": blr(0.03, -0.05), "days_ago": 30, "resolved_days_ago": 25,
         "staff": staff_users[2]},

        {"title": "Sewage overflow on BTM Layout main road",
         "desc": "Sewage is overflowing onto the main road creating health hazard.",
         "cat": models.ComplaintCategory.sanitation, "pri": models.ComplaintPriority.critical,
         "status": models.ComplaintStatus.assigned, "dept": departments[1],
         "lat_lng": blr(-0.04, 0.02), "days_ago": 6,
         "staff": staff_users[1]},

        {"title": "Public safety concern: abandoned vehicle blocking road",
         "desc": "An abandoned vehicle has been blocking the road for 2 weeks now.",
         "cat": models.ComplaintCategory.public_safety, "pri": models.ComplaintPriority.medium,
         "status": models.ComplaintStatus.closed, "dept": departments[4],
         "lat_lng": blr(0.05, 0.07), "days_ago": 35, "resolved_days_ago": 28,
         "staff": None},

        {"title": "Trees fallen on road after rain in Malleswaram",
         "desc": "Several trees have fallen on the road blocking traffic after last night's storm.",
         "cat": models.ComplaintCategory.road_damage, "pri": models.ComplaintPriority.high,
         "status": models.ComplaintStatus.resolved, "dept": departments[0],
         "lat_lng": blr(0.09, -0.02), "days_ago": 25, "resolved_days_ago": 23,
         "staff": staff_users[0]},

        {"title": "No electricity for 24 hours in Rajajinagar",
         "desc": "Complete power outage for 24 hours. Patients with medical equipment at risk.",
         "cat": models.ComplaintCategory.electricity, "pri": models.ComplaintPriority.critical,
         "status": models.ComplaintStatus.resolved, "dept": departments[2],
         "lat_lng": blr(-0.06, -0.06), "days_ago": 40, "resolved_days_ago": 38,
         "staff": staff_users[2]},

        {"title": "Park grass uncut for months in Sadashivanagar",
         "desc": "Park grass and bushes have not been trimmed for months. Snakes spotted.",
         "cat": models.ComplaintCategory.parks_recreation, "pri": models.ComplaintPriority.medium,
         "status": models.ComplaintStatus.in_progress, "dept": departments[3],
         "lat_lng": blr(0.07, -0.08), "days_ago": 18,
         "staff": None},

        {"title": "Water meter not working in Basavanagudi",
         "desc": "The water meter has been broken for 2 months causing billing issues.",
         "cat": models.ComplaintCategory.water_supply, "pri": models.ComplaintPriority.low,
         "status": models.ComplaintStatus.pending, "dept": None,
         "lat_lng": blr(-0.08, 0.01), "days_ago": 14,
         "staff": None},

        {"title": "Crumbling footpath near NIMHANS",
         "desc": "The footpath is broken and crumbling. Senior citizens falling and getting injured.",
         "cat": models.ComplaintCategory.road_damage, "pri": models.ComplaintPriority.medium,
         "status": models.ComplaintStatus.pending, "dept": None,
         "lat_lng": blr(0.02, -0.07), "days_ago": 9,
         "staff": None},

        {"title": "Loud construction noise before 6 AM in Yelahanka",
         "desc": "A construction site starts work at 4 AM violating noise ordinances.",
         "cat": models.ComplaintCategory.noise_complaint, "pri": models.ComplaintPriority.medium,
         "status": models.ComplaintStatus.rejected, "dept": None,
         "lat_lng": blr(0.1, 0.1), "days_ago": 20,
         "staff": None},

        {"title": "Illegal dumping of waste near lake",
         "desc": "Industrial waste is being illegally dumped near the lake.",
         "cat": models.ComplaintCategory.sanitation, "pri": models.ComplaintPriority.critical,
         "status": models.ComplaintStatus.in_progress, "dept": departments[1],
         "lat_lng": blr(-0.09, -0.07), "days_ago": 11,
         "staff": staff_users[1]},

        {"title": "Street light out near school creating danger",
         "desc": "Street light near the school has been out. Children walking in dark.",
         "cat": models.ComplaintCategory.electricity, "pri": models.ComplaintPriority.high,
         "status": models.ComplaintStatus.assigned, "dept": departments[2],
         "lat_lng": blr(0.04, 0.09), "days_ago": 4,
         "staff": staff_users[2]},

        {"title": "Cattle on road near Electronic City",
         "desc": "Herd of cattle frequently blocks traffic on the main road.",
         "cat": models.ComplaintCategory.animal_control, "pri": models.ComplaintPriority.medium,
         "status": models.ComplaintStatus.pending, "dept": None,
         "lat_lng": blr(-0.1, 0.09), "days_ago": 2,
         "staff": None},

        {"title": "Broken swing in children's park on 12th Cross",
         "desc": "The swing in children's park is broken. Child got injured last week.",
         "cat": models.ComplaintCategory.parks_recreation, "pri": models.ComplaintPriority.high,
         "status": models.ComplaintStatus.closed, "dept": departments[3],
         "lat_lng": blr(0.06, -0.09), "days_ago": 28, "resolved_days_ago": 20,
         "staff": None},

        {"title": "Illegal construction in residential zone Whitefield",
         "desc": "Commercial building being constructed in designated residential zone.",
         "cat": models.ComplaintCategory.illegal_construction, "pri": models.ComplaintPriority.high,
         "status": models.ComplaintStatus.in_progress, "dept": departments[4],
         "lat_lng": blr(-0.03, 0.08), "days_ago": 22,
         "staff": None},

        {"title": "Drain blocked causing flooding in Bellandur",
         "desc": "Storm drain completely blocked causing major flooding in the area during rains.",
         "cat": models.ComplaintCategory.sanitation, "pri": models.ComplaintPriority.high,
         "status": models.ComplaintStatus.resolved, "dept": departments[1],
         "lat_lng": blr(0.08, 0.04), "days_ago": 48, "resolved_days_ago": 44,
         "staff": staff_users[1]},

        {"title": "No power supply to water pump in Bommanahalli",
         "desc": "The power supply to the community water pump is cut, leaving 500 families without water.",
         "cat": models.ComplaintCategory.electricity, "pri": models.ComplaintPriority.critical,
         "status": models.ComplaintStatus.resolved, "dept": departments[2],
         "lat_lng": blr(-0.07, 0.05), "days_ago": 35, "resolved_days_ago": 32,
         "staff": staff_users[2]},

        {"title": "Road divider damaged causing accidents",
         "desc": "The road divider near NH7 is completely broken. 3 accidents reported this week.",
         "cat": models.ComplaintCategory.road_damage, "pri": models.ComplaintPriority.critical,
         "status": models.ComplaintStatus.assigned, "dept": departments[0],
         "lat_lng": blr(0.09, 0.08), "days_ago": 3,
         "staff": staff_users[0]},

        {"title": "Public toilet locked in bus stand",
         "desc": "Public toilet in the bus stand has been locked for 2 weeks.",
         "cat": models.ComplaintCategory.sanitation, "pri": models.ComplaintPriority.medium,
         "status": models.ComplaintStatus.pending, "dept": None,
         "lat_lng": blr(-0.02, -0.08), "days_ago": 6,
         "staff": None},

        {"title": "Monkey menace in residential area Hennur",
         "desc": "Large group of monkeys entering houses and attacking residents.",
         "cat": models.ComplaintCategory.animal_control, "pri": models.ComplaintPriority.high,
         "status": models.ComplaintStatus.in_progress, "dept": departments[4],
         "lat_lng": blr(0.11, -0.04), "days_ago": 7,
         "staff": None},

        {"title": "Water contamination in Vijayanagar area",
         "desc": "Tap water is brown/yellow and smells foul. Many residents reporting illness.",
         "cat": models.ComplaintCategory.water_supply, "pri": models.ComplaintPriority.critical,
         "status": models.ComplaintStatus.in_progress, "dept": departments[1],
         "lat_lng": blr(-0.05, -0.09), "days_ago": 5,
         "staff": staff_users[1]},

        {"title": "Footpath encroached by vendor near City Market",
         "desc": "Street vendor has permanently occupied the entire footpath blocking pedestrians.",
         "cat": models.ComplaintCategory.illegal_construction, "pri": models.ComplaintPriority.low,
         "status": models.ComplaintStatus.pending, "dept": None,
         "lat_lng": blr(0.00, 0.00), "days_ago": 1,
         "staff": None},
    ]

    complaint_records = []
    for idx, cd in enumerate(complaints_data):
        citizen = citizens[idx % len(citizens)]
        created_at = now - timedelta(days=cd["days_ago"])
        resolved_at = None
        if "resolved_days_ago" in cd:
            resolved_at = now - timedelta(days=cd["resolved_days_ago"])

        # SLA deadline
        sla_deadline = None
        if cd.get("dept"):
            sla_deadline = created_at + timedelta(days=cd["dept"].sla_days)

        date_str = created_at.strftime("%Y%m%d")
        complaint_id_str = f"CMP-{date_str}-{idx+1:04d}"

        lat, lng = cd["lat_lng"]

        c = models.Complaint(
            id=str(uuid.uuid4()),
            complaint_id=complaint_id_str,
            title=cd["title"],
            description=cd["desc"],
            category=cd["cat"],
            status=cd["status"],
            priority=cd["pri"],
            citizen_id=citizen.id,
            assigned_to=cd["staff"].id if cd.get("staff") else None,
            department_id=cd["dept"].id if cd.get("dept") else None,
            location_lat=lat,
            location_lng=lng,
            location_address=f"Bangalore, Karnataka - {cd['title'][:30]}",
            created_at=created_at,
            updated_at=created_at,
            resolved_at=resolved_at,
            sla_deadline=sla_deadline,
            is_duplicate=False,
            upvotes=random.randint(0, 50),
            views=random.randint(5, 200),
        )
        db.add(c)
        complaint_records.append(c)

    db.flush()

    # Mark a couple as duplicates
    if len(complaint_records) >= 11:
        complaint_records[10].is_duplicate = True
        complaint_records[10].duplicate_of = complaint_records[0].complaint_id

    # Add some complaint updates
    updates_data = [
        (0, admin, models.ComplaintStatus.resolved, "Issue has been fully resolved. Road repaired."),
        (1, staff_users[0], models.ComplaintStatus.in_progress, "Crew dispatched. Repair in progress."),
        (2, staff_users[2], models.ComplaintStatus.assigned, "Assigned to electrical team for investigation."),
        (3, admin, models.ComplaintStatus.resolved, "Pipe repaired and road cleared."),
        (4, staff_users[1], models.ComplaintStatus.closed, "Garbage cleared. Regular schedule resumed."),
        (5, admin, models.ComplaintStatus.in_progress, "Animal control team dispatched."),
        (11, staff_users[2], models.ComplaintStatus.resolved, "Power restored and fluctuation fixed."),
        (15, staff_users[2], models.ComplaintStatus.resolved, "Power restored within 2 hours."),
        (25, staff_users[1], models.ComplaintStatus.resolved, "Drain unblocked. Area cleared."),
    ]

    for ci, user, status, comment in updates_data:
        if ci < len(complaint_records):
            update = models.ComplaintUpdate(
                id=str(uuid.uuid4()),
                complaint_id=complaint_records[ci].id,
                user_id=user.id,
                status=status,
                comment=comment,
                created_at=complaint_records[ci].updated_at,
            )
            db.add(update)

    db.commit()
    print("✅ Database seeded successfully!")
