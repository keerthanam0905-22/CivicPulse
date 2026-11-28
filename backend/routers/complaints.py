import math
import uuid
import os
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Dict

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form
from sqlalchemy.orm import Session
from sqlalchemy import select

from database import get_db
import models
import schemas
import auth

router = APIRouter(prefix="/complaints", tags=["complaints"])

# ---------------------------------------------------------------------------
# Category → Department routing table.
# Maps each ComplaintCategory value to a canonical department *name* as seeded
# in the departments table.  Admin can override at any time via PUT /assign.
# ---------------------------------------------------------------------------
CATEGORY_DEPARTMENT_MAP: Dict[str, str] = {
    "road_damage":           "Roads & Infrastructure",
    "illegal_construction":  "Roads & Infrastructure",
    "water_supply":          "Water & Sanitation",
    "electricity":           "Electricity",
    "sanitation":            "Water & Sanitation",
    "public_safety":         "Public Safety",
    "noise_complaint":       "Public Safety",
    "parks_recreation":      "Parks & Recreation",
    "animal_control":        "Parks & Recreation",
    "other":                 "Roads & Infrastructure",
}


def _record_assignment(
    db: Session,
    complaint: models.Complaint,
    action_type: models.AssignmentAction,
    new_department: models.Department,
    new_assigned_to_id: Optional[str],
    assigned_by_id: Optional[str],
    notes: Optional[str] = None,
) -> None:
    """
    Inserts one ComplaintAssignment row capturing a full before/after snapshot of
    the routing/assignment transition.  Called inside the same DB transaction as
    the complaint mutation so they commit or roll back atomically.
    """
    db.add(models.ComplaintAssignment(
        id=str(uuid.uuid4()),
        complaint_id=complaint.id,
        assigned_by=assigned_by_id,
        previous_department_id=complaint.department_id,
        new_department_id=new_department.id,
        previous_assigned_to=complaint.assigned_to,
        new_assigned_to=new_assigned_to_id,
        action_type=action_type,
        notes=notes,
        created_at=datetime.now(timezone.utc),
    ))

EARTH_RADIUS_M = 6371000  # metres


def haversine_distance(lat1, lng1, lat2, lng2) -> float:
    """Return distance in metres between two lat/lng points."""
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * EARTH_RADIUS_M * math.asin(math.sqrt(a))


def generate_complaint_id(db: Session) -> str:
    date_str = datetime.now(timezone.utc).strftime("%Y%m%d")
    prefix = f"CMP-{date_str}-"
    count = db.query(models.Complaint).filter(models.Complaint.complaint_id.like(f"{prefix}%")).count()
    return f"{prefix}{count + 1:04d}"


def build_complaint_out(c: models.Complaint) -> schemas.ComplaintOut:
    updates = []
    for u in (c.updates_history or []):
        updates.append(schemas.ComplaintUpdateOut(
            id=u.id,
            complaint_id=u.complaint_id,
            user_id=u.user_id,
            status=u.status,
            comment=u.comment,
            created_at=u.created_at,
            user_name=u.user.full_name if u.user else None,
        ))

    escalations_out = []
    for e in (c.escalations or []):
        escalations_out.append(schemas.EscalationOut(
            id=e.id,
            complaint_id=e.complaint_id,
            staff_id=e.staff_id,
            staff_name=e.staff.full_name if e.staff else None,
            reason=e.reason,
            note=e.note,
            status=e.status,
            created_at=e.created_at,
        ))

    media_out = []
    for m in (c.media_attachments or []):
        media_out.append(schemas.ComplaintMediaOut(
            id=m.id,
            complaint_id=m.complaint_id,
            media_type=m.media_type,
            file_url=m.file_url,
            thumbnail_url=m.thumbnail_url,
            storage_key=m.storage_key,
            original_filename=m.original_filename,
            file_size=m.file_size,
            mime_type=m.mime_type,
            duration_seconds=m.duration_seconds,
            status=m.status,
            error_message=m.error_message,
            created_at=m.created_at,
        ))

    assignments_out = []
    for a in (c.assignment_history or []):
        assignments_out.append(schemas.ComplaintAssignmentOut(
            id=a.id,
            complaint_id=a.complaint_id,
            assigned_by=a.assigned_by,
            assigned_by_name=a.assigner.full_name if a.assigner else None,
            previous_department_id=a.previous_department_id,
            previous_department_name=a.previous_department.name if a.previous_department else None,
            new_department_id=a.new_department_id,
            new_department_name=a.new_department.name if a.new_department else None,
            previous_assigned_to=a.previous_assigned_to,
            previous_assigned_to_name=a.previous_assignee.full_name if a.previous_assignee else None,
            new_assigned_to=a.new_assigned_to,
            new_assigned_to_name=a.new_assignee.full_name if a.new_assignee else None,
            action_type=a.action_type,
            notes=a.notes,
            created_at=a.created_at,
        ))

    return schemas.ComplaintOut(
        id=c.id,
        complaint_id=c.complaint_id,
        title=c.title,
        description=c.description,
        category=c.category,
        status=c.status,
        priority=c.priority,
        citizen_id=c.citizen_id,
        citizen_name=c.citizen.full_name if c.citizen else None,
        assigned_to=c.assigned_to,
        assigned_to_name=c.assignee.full_name if c.assignee else None,
        department_id=c.department_id,
        department_name=c.department.name if c.department else None,
        location_lat=c.location_lat,
        location_lng=c.location_lng,
        location_address=c.location_address,
        image_url=c.image_url,
        created_at=c.created_at,
        updated_at=c.updated_at,
        resolved_at=c.resolved_at,
        sla_deadline=c.sla_deadline,
        is_duplicate=c.is_duplicate,
        duplicate_of=c.duplicate_of,
        is_escalated=bool(c.is_escalated),
        upvotes=c.upvotes,
        views=c.views,
        updates_history=updates,
        escalations=escalations_out,
        media_attachments=media_out,
        assignment_history=assignments_out,
    )


@router.post("/", response_model=schemas.ComplaintOut, status_code=201)
async def create_complaint(
    title: str = Form(...),
    description: str = Form(...),
    category: str = Form(...),
    priority: str = Form("medium"),
    location_lat: Optional[float] = Form(None),
    location_lng: Optional[float] = Form(None),
    location_address: Optional[str] = Form(None),
    image: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    # Save image if provided
    image_url = None
    if image and image.filename:
        os.makedirs("uploads", exist_ok=True)
        ext = os.path.splitext(image.filename)[1]
        filename = f"{uuid.uuid4().hex}{ext}"
        filepath = os.path.join("uploads", filename)
        content = await image.read()
        with open(filepath, "wb") as f:
            f.write(content)
        image_url = f"/uploads/{filename}"

    # Validate category and priority enums upfront with clear error messages
    try:
        cat_enum = models.ComplaintCategory(category)
    except ValueError:
        raise HTTPException(
            status_code=422,
            detail=f"Unknown complaint category '{category}'. Valid values: {[c.value for c in models.ComplaintCategory]}"
        )
    try:
        prio_enum = models.ComplaintPriority(priority)
    except ValueError:
        raise HTTPException(
            status_code=422,
            detail=f"Unknown priority '{priority}'. Valid values: {[p.value for p in models.ComplaintPriority]}"
        )

    # Duplicate detection: same category + within 100m radius
    is_duplicate = False
    duplicate_of_id = None
    if location_lat is not None and location_lng is not None:
        nearby = db.query(models.Complaint).filter(
            models.Complaint.category == cat_enum,
            models.Complaint.location_lat.isnot(None),
            models.Complaint.location_lng.isnot(None),
            models.Complaint.status.notin_([models.ComplaintStatus.closed, models.ComplaintStatus.rejected]),
        ).all()
        for nb in nearby:
            dist = haversine_distance(
                location_lat, location_lng,
                nb.location_lat, nb.location_lng
            )
            if dist <= 100:
                is_duplicate = True
                duplicate_of_id = nb.complaint_id
                break

    # ── Auto-routing: map category to department name ──────────────────────
    # Look up the target department name from the routing table.
    # If the department name exists in the DB, auto-assign; otherwise leave
    # the complaint pending so an Admin can manually assign it.
    target_dept_name = CATEGORY_DEPARTMENT_MAP.get(cat_enum.value)
    auto_dept: Optional[models.Department] = None
    if target_dept_name:
        auto_dept = db.query(models.Department).filter(
            models.Department.name == target_dept_name
        ).first()
        # Graceful degradation: if the department row is missing (misconfigured
        # seed), route as pending rather than crashing the submission.

    complaint_id_str = generate_complaint_id(db)
    now = datetime.now(timezone.utc)

    # Determine initial status and SLA based on routing result
    initial_status = models.ComplaintStatus.assigned if auto_dept else models.ComplaintStatus.pending
    sla_deadline = (now + timedelta(days=auto_dept.sla_days)) if auto_dept else None

    new_complaint = models.Complaint(
        id=str(uuid.uuid4()),
        complaint_id=complaint_id_str,
        title=title,
        description=description,
        category=cat_enum,
        status=initial_status,
        priority=prio_enum,
        citizen_id=current_user.id,
        department_id=auto_dept.id if auto_dept else None,
        location_lat=location_lat,
        location_lng=location_lng,
        location_address=location_address,
        image_url=image_url,
        is_duplicate=is_duplicate,
        duplicate_of=duplicate_of_id,
        sla_deadline=sla_deadline,
        created_at=now,
        updated_at=now,
        upvotes=0,
        views=0,
    )
    db.add(new_complaint)
    db.flush()  # Assign PK before logging assignment history

    # Record auto-routing in assignment history if a department was matched
    if auto_dept:
        _record_assignment(
            db=db,
            complaint=new_complaint,
            action_type=models.AssignmentAction.auto_routed,
            new_department=auto_dept,
            new_assigned_to_id=None,
            assigned_by_id=None,
            notes=f"Auto-routed to '{auto_dept.name}' based on category '{cat_enum.value}'",
        )
        # Timeline entry
        db.add(models.ComplaintUpdate(
            id=str(uuid.uuid4()),
            complaint_id=new_complaint.id,
            user_id=current_user.id,
            status=initial_status,
            comment=f"Auto-routed to department: {auto_dept.name} (SLA: {auto_dept.sla_days} days)",
            created_at=now,
        ))

    db.commit()
    db.refresh(new_complaint)
    return build_complaint_out(new_complaint)


@router.get("/map/points", response_model=List[schemas.MapPoint])
def get_map_points(
    db: Session = Depends(get_db),
    status: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
):
    q = db.query(models.Complaint).filter(
        models.Complaint.location_lat.isnot(None),
        models.Complaint.location_lng.isnot(None),
    )

    if status and isinstance(status, str):
        try:
            q = q.filter(models.Complaint.status == models.ComplaintStatus(status))
        except ValueError:
            pass

    if category and isinstance(category, str):
        cat_match = None
        for c in models.ComplaintCategory:
            if c.value == category or (category in ["roads_infrastructure", "roads_and_infrastructure"] and c.value == "road_damage"):
                cat_match = c
                break
        if cat_match:
            q = q.filter(models.Complaint.category == cat_match)

    if priority and isinstance(priority, str):
        try:
            q = q.filter(models.Complaint.priority == models.ComplaintPriority(priority))
        except ValueError:
            pass

    complaints = q.all()
    return [
        schemas.MapPoint(
            id=c.id,
            complaint_id=c.complaint_id,
            lat=c.location_lat,
            lng=c.location_lng,
            status=c.status,
            category=c.category,
            title=c.title,
            priority=c.priority,
            location_address=c.location_address,
            description=c.description,
        )
        for c in complaints
    ]


@router.get("/", response_model=schemas.ComplaintsListOut)
def list_complaints(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
    status: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    department_id: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    my_complaints: bool = Query(False),
    is_escalated: Optional[bool] = Query(None),
    skip: int = 0,
    limit: int = 50,
):
    q = db.query(models.Complaint)

    if my_complaints is True:
        q = q.filter(models.Complaint.citizen_id == current_user.id)
    elif current_user.role == models.UserRole.staff:
        # Staff see their department's complaints
        if current_user.department_id:
            q = q.filter(models.Complaint.department_id == current_user.department_id)

    if is_escalated is not None and isinstance(is_escalated, bool):
        q = q.filter(models.Complaint.is_escalated == is_escalated)

    if status and isinstance(status, str):
        try:
            q = q.filter(models.Complaint.status == models.ComplaintStatus(status))
        except ValueError:
            raise HTTPException(status_code=400, detail=f"Invalid status: {status}")

    if category and isinstance(category, str):
        try:
            q = q.filter(models.Complaint.category == models.ComplaintCategory(category))
        except ValueError:
            raise HTTPException(status_code=400, detail=f"Invalid category: {category}")

    if department_id and isinstance(department_id, str):
        q = q.filter(models.Complaint.department_id == department_id)

    if priority and isinstance(priority, str):
        try:
            q = q.filter(models.Complaint.priority == models.ComplaintPriority(priority))
        except ValueError:
            raise HTTPException(status_code=400, detail=f"Invalid priority: {priority}")

    if search and isinstance(search, str):
        like = f"%{search}%"
        q = q.filter(
            models.Complaint.title.ilike(like) |
            models.Complaint.description.ilike(like) |
            models.Complaint.complaint_id.ilike(like)
        )

    total = q.count()
    complaints = q.order_by(models.Complaint.created_at.desc()).offset(skip).limit(limit).all()
    return schemas.ComplaintsListOut(
        items=[build_complaint_out(c) for c in complaints],
        total=total,
        skip=skip,
        limit=limit,
    )


@router.get("/{complaint_id}/updates", response_model=List[schemas.ComplaintUpdateOut])
def get_complaint_updates(
    complaint_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    complaint = db.query(models.Complaint).filter(
        (models.Complaint.id == complaint_id) | (models.Complaint.complaint_id == complaint_id)
    ).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    updates = db.query(models.ComplaintUpdate).filter(
        models.ComplaintUpdate.complaint_id == complaint.id
    ).order_by(models.ComplaintUpdate.created_at.asc()).all()
    return [
        schemas.ComplaintUpdateOut(
            id=u.id,
            complaint_id=u.complaint_id,
            user_id=u.user_id,
            status=u.status,
            comment=u.comment,
            created_at=u.created_at,
            user_name=u.user.full_name if u.user else None,
        )
        for u in updates
    ]


@router.get("/{complaint_id}", response_model=schemas.ComplaintOut)
def get_complaint(
    complaint_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    complaint = db.query(models.Complaint).filter(
        (models.Complaint.id == complaint_id) | (models.Complaint.complaint_id == complaint_id)
    ).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    # Increment views
    complaint.views += 1
    db.commit()
    db.refresh(complaint)
    return build_complaint_out(complaint)


@router.put("/{complaint_id}/assign", response_model=schemas.ComplaintOut)
def assign_complaint(
    complaint_id: str,
    assign_data: schemas.ComplaintAssignRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_admin),
):
    complaint = db.query(models.Complaint).filter(
        (models.Complaint.id == complaint_id) | (models.Complaint.complaint_id == complaint_id)
    ).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    dept = db.query(models.Department).filter(models.Department.id == assign_data.department_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")

    # Validate staff member if provided
    new_assigned_to_id: Optional[str] = complaint.assigned_to  # default: preserve existing
    if assign_data.assigned_to:
        staff_user = db.query(models.User).filter(models.User.id == assign_data.assigned_to).first()
        if not staff_user:
            raise HTTPException(status_code=404, detail="Staff user not found")
        if staff_user.role not in [models.UserRole.staff, models.UserRole.admin]:
            raise HTTPException(status_code=400, detail="Assigned user must have a staff or admin role")
        new_assigned_to_id = assign_data.assigned_to
    elif assign_data.assigned_to is None and "assigned_to" in (assign_data.model_fields_set or set()):
        # Explicitly clearing staff assignment
        new_assigned_to_id = None

    # Determine audit action type
    changing_dept = complaint.department_id != assign_data.department_id
    action_type = (
        models.AssignmentAction.reassigned if complaint.department_id else models.AssignmentAction.admin_assigned
    )

    now = datetime.now(timezone.utc)

    # Build human-readable audit note
    notes_parts = []
    if changing_dept:
        old_dept = db.query(models.Department).filter(models.Department.id == complaint.department_id).first()
        notes_parts.append(f"Department: '{old_dept.name if old_dept else 'None'}' → '{dept.name}'")
    if new_assigned_to_id != complaint.assigned_to:
        old_staff = db.query(models.User).filter(models.User.id == complaint.assigned_to).first()
        new_staff = db.query(models.User).filter(models.User.id == new_assigned_to_id).first()
        notes_parts.append(f"Assignee: '{old_staff.full_name if old_staff else 'None'}' → '{new_staff.full_name if new_staff else 'None'}'")
    audit_notes = "; ".join(notes_parts) if notes_parts else f"Admin assigned to department: {dept.name}"

    # Record structured assignment history (before mutating complaint fields)
    _record_assignment(
        db=db,
        complaint=complaint,
        action_type=action_type,
        new_department=dept,
        new_assigned_to_id=new_assigned_to_id,
        assigned_by_id=current_user.id,
        notes=audit_notes,
    )

    # Apply mutations
    complaint.department_id = assign_data.department_id
    complaint.assigned_to = new_assigned_to_id
    complaint.status = models.ComplaintStatus.assigned
    complaint.sla_deadline = now + timedelta(days=dept.sla_days)
    complaint.updated_at = now

    # Timeline update
    timeline_comment = f"[Admin Assignment] {audit_notes}" if notes_parts else f"Assigned to department: {dept.name}"
    if assign_data.assigned_to and new_assigned_to_id:
        staff_user_obj = db.query(models.User).filter(models.User.id == new_assigned_to_id).first()
        timeline_comment += f" | Staff: {staff_user_obj.full_name if staff_user_obj else new_assigned_to_id}"

    db.add(models.ComplaintUpdate(
        id=str(uuid.uuid4()),
        complaint_id=complaint.id,
        user_id=current_user.id,
        status=models.ComplaintStatus.assigned,
        comment=timeline_comment,
        created_at=now,
    ))
    db.commit()
    db.refresh(complaint)
    return build_complaint_out(complaint)


@router.post("/{complaint_id}/claim", response_model=schemas.ComplaintOut)
def claim_complaint(
    complaint_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_staff_or_admin),
):
    """
    Atomically assigns ownership of an unassigned complaint to the requesting
    staff member.

    Rules enforced:
    - Staff may only claim complaints routed to their own department.
    - Admin may claim any complaint regardless of department.
    - A complaint already owned by a specific staff member cannot be claimed
      by another staff member (admin can still reassign via PUT /assign).
    - The check-and-set is performed inside a single DB transaction with a
      row-level read to prevent two staff members claiming simultaneously.
    """
    # Lock the complaint row for the duration of this transaction (SQLite
    # serialises writes; for PostgreSQL this becomes a SELECT … FOR UPDATE).
    complaint = (
        db.query(models.Complaint)
        .filter(
            (models.Complaint.id == complaint_id) |
            (models.Complaint.complaint_id == complaint_id)
        )
        .with_for_update()   # row-level write lock
        .first()
    )
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    # Department authorization check
    if current_user.role == models.UserRole.staff:
        if not current_user.department_id:
            raise HTTPException(
                status_code=403,
                detail="Your account is not assigned to any department. Contact an administrator."
            )
        if complaint.department_id and complaint.department_id != current_user.department_id:
            raise HTTPException(
                status_code=403,
                detail="You can only claim complaints routed to your own department."
            )
        if complaint.department_id is None:
            raise HTTPException(
                status_code=400,
                detail="This complaint has not yet been assigned to a department. An admin must route it first."
            )

    # Atomicity guard: reject if already owned by a different staff member
    if complaint.assigned_to and complaint.assigned_to != current_user.id:
        already_owner = db.query(models.User).filter(models.User.id == complaint.assigned_to).first()
        raise HTTPException(
            status_code=409,
            detail=(
                f"Complaint is already owned by "
                f"'{already_owner.full_name if already_owner else complaint.assigned_to}'. "
                "Use PUT /assign if reassignment is required (Admin only)."
            ),
        )

    # Idempotency: staff already own this complaint
    if complaint.assigned_to == current_user.id:
        raise HTTPException(
            status_code=400,
            detail="You already own this complaint."
        )

    # Resolve the department object for the audit record
    dept = db.query(models.Department).filter(models.Department.id == complaint.department_id).first()
    if not dept:
        raise HTTPException(status_code=500, detail="Complaint department record is inconsistent. Contact admin.")

    now = datetime.now(timezone.utc)

    # Audit history (before mutating complaint)
    _record_assignment(
        db=db,
        complaint=complaint,
        action_type=models.AssignmentAction.staff_claimed,
        new_department=dept,
        new_assigned_to_id=current_user.id,
        assigned_by_id=current_user.id,
        notes=f"Self-claimed by {current_user.full_name} ({current_user.email})",
    )

    # Mutate complaint
    complaint.assigned_to = current_user.id
    if complaint.status == models.ComplaintStatus.pending:
        complaint.status = models.ComplaintStatus.in_progress
    elif complaint.status == models.ComplaintStatus.assigned:
        complaint.status = models.ComplaintStatus.in_progress
    complaint.updated_at = now

    # Timeline entry
    db.add(models.ComplaintUpdate(
        id=str(uuid.uuid4()),
        complaint_id=complaint.id,
        user_id=current_user.id,
        status=complaint.status,
        comment=f"Claimed by {current_user.full_name}. Status set to In Progress.",
        created_at=now,
    ))

    db.commit()
    db.refresh(complaint)
    return build_complaint_out(complaint)


@router.get("/{complaint_id}/assignments", response_model=List[schemas.ComplaintAssignmentOut])
def get_complaint_assignments(
    complaint_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    """Returns the full structured assignment audit trail for a complaint."""
    complaint = db.query(models.Complaint).filter(
        (models.Complaint.id == complaint_id) | (models.Complaint.complaint_id == complaint_id)
    ).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    assignments = (
        db.query(models.ComplaintAssignment)
        .filter(models.ComplaintAssignment.complaint_id == complaint.id)
        .order_by(models.ComplaintAssignment.created_at.asc())
        .all()
    )
    return [
        schemas.ComplaintAssignmentOut(
            id=a.id,
            complaint_id=a.complaint_id,
            assigned_by=a.assigned_by,
            assigned_by_name=a.assigner.full_name if a.assigner else None,
            previous_department_id=a.previous_department_id,
            previous_department_name=a.previous_department.name if a.previous_department else None,
            new_department_id=a.new_department_id,
            new_department_name=a.new_department.name if a.new_department else None,
            previous_assigned_to=a.previous_assigned_to,
            previous_assigned_to_name=a.previous_assignee.full_name if a.previous_assignee else None,
            new_assigned_to=a.new_assigned_to,
            new_assigned_to_name=a.new_assignee.full_name if a.new_assignee else None,
            action_type=a.action_type,
            notes=a.notes,
            created_at=a.created_at,
        )
        for a in assignments
    ]


@router.put("/{complaint_id}/status", response_model=schemas.ComplaintOut)
def update_complaint_status(
    complaint_id: str,
    update_data: schemas.ComplaintUpdateRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_staff_or_admin),
):
    complaint = db.query(models.Complaint).filter(
        (models.Complaint.id == complaint_id) | (models.Complaint.complaint_id == complaint_id)
    ).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    # Staff can only update their department's complaints
    if current_user.role == models.UserRole.staff:
        if complaint.department_id != current_user.department_id:
            raise HTTPException(status_code=403, detail="Not authorized to update this complaint")

    old_status = complaint.status
    complaint.status = update_data.status
    complaint.updated_at = datetime.now(timezone.utc)

    if update_data.status in [models.ComplaintStatus.resolved, models.ComplaintStatus.closed]:
        complaint.resolved_at = datetime.now(timezone.utc)

    update_record = models.ComplaintUpdate(
        id=str(uuid.uuid4()),
        complaint_id=complaint.id,
        user_id=current_user.id,
        status=update_data.status,
        comment=update_data.comment,
        created_at=datetime.now(timezone.utc),
    )
    db.add(update_record)
    db.commit()
    db.refresh(complaint)
    return build_complaint_out(complaint)


@router.post("/{complaint_id}/upvote", response_model=schemas.ComplaintOut)
def upvote_complaint(
    complaint_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    complaint = db.query(models.Complaint).filter(
        (models.Complaint.id == complaint_id) | (models.Complaint.complaint_id == complaint_id)
    ).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    complaint.upvotes += 1
    complaint.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(complaint)
    return build_complaint_out(complaint)


@router.delete("/{complaint_id}", status_code=204)
def delete_complaint(
    complaint_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_admin),
):
    complaint = db.query(models.Complaint).filter(
        (models.Complaint.id == complaint_id) | (models.Complaint.complaint_id == complaint_id)
    ).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    # Delete related records first
    db.query(models.ComplaintUpdate).filter(models.ComplaintUpdate.complaint_id == complaint.id).delete()
    db.query(models.Escalation).filter(models.Escalation.complaint_id == complaint.id).delete()
    db.delete(complaint)
    db.commit()
    return None


@router.post("/{complaint_id}/escalate", response_model=schemas.ComplaintOut)
def escalate_complaint(
    complaint_id: str,
    data: schemas.EscalationCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_staff_or_admin),
):
    complaint = db.query(models.Complaint).filter(
        (models.Complaint.id == complaint_id) | (models.Complaint.complaint_id == complaint_id)
    ).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    # Staff can only escalate complaints for their department
    if current_user.role == models.UserRole.staff:
        if complaint.department_id and current_user.department_id and complaint.department_id != current_user.department_id:
            raise HTTPException(status_code=403, detail="Not authorized to escalate complaints outside your department")

    # Prevent duplicate active escalations
    if complaint.is_escalated:
        raise HTTPException(
            status_code=400,
            detail="Complaint has already been escalated to a supervisor. An active escalation is on file."
        )

    now = datetime.now(timezone.utc)
    esc_record = models.Escalation(
        id=str(uuid.uuid4()),
        complaint_id=complaint.id,
        staff_id=current_user.id,
        reason=data.reason,
        note=data.note,
        status="pending_review",
        created_at=now,
    )
    db.add(esc_record)

    complaint.is_escalated = True
    complaint.updated_at = now

    # Add timeline update record
    timeline_comment = f"🚨 [ESCALATED TO SUPERVISOR] Reason: {data.reason}"
    if data.note:
        timeline_comment += f" | Staff Note: {data.note}"

    update_log = models.ComplaintUpdate(
        id=str(uuid.uuid4()),
        complaint_id=complaint.id,
        user_id=current_user.id,
        status=complaint.status,
        comment=timeline_comment,
        created_at=now,
    )
    db.add(update_log)

    # Notify admins
    admins = db.query(models.User).filter(models.User.role == models.UserRole.admin).all()
    dept_name = complaint.department.name if complaint.department else "General"
    for admin in admins:
        notif = models.Notification(
            id=str(uuid.uuid4()),
            user_id=admin.id,
            title=f"URGENT Escalation on #{complaint.complaint_id}",
            message=f"{current_user.full_name} escalated overdue issue '{complaint.title}' ({dept_name}). Reason: {data.reason}",
            created_at=now,
        )
        db.add(notif)

    db.commit()
    db.refresh(complaint)
    return build_complaint_out(complaint)


@router.get("/{complaint_id}/escalations", response_model=List[schemas.EscalationOut])
def get_complaint_escalations(
    complaint_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    complaint = db.query(models.Complaint).filter(
        (models.Complaint.id == complaint_id) | (models.Complaint.complaint_id == complaint_id)
    ).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    escalations = db.query(models.Escalation).filter(
        models.Escalation.complaint_id == complaint.id
    ).order_by(models.Escalation.created_at.desc()).all()

    return [
        schemas.EscalationOut(
            id=e.id,
            complaint_id=e.complaint_id,
            staff_id=e.staff_id,
            staff_name=e.staff.full_name if e.staff else None,
            reason=e.reason,
            note=e.note,
            status=e.status,
            created_at=e.created_at,
        )
        for e in escalations
    ]
