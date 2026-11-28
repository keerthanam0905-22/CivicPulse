import math
import uuid
import os
from datetime import datetime, timezone, timedelta
from typing import Optional, List

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form
from sqlalchemy.orm import Session

from database import get_db
import models
import schemas
import auth

router = APIRouter(prefix="/complaints", tags=["complaints"])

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

    cat_enum = models.ComplaintCategory(category)
    prio_enum = models.ComplaintPriority(priority)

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

    complaint_id = generate_complaint_id(db)
    now = datetime.now(timezone.utc)

    new_complaint = models.Complaint(
        id=str(uuid.uuid4()),
        complaint_id=complaint_id,
        title=title,
        description=description,
        category=cat_enum,
        status=models.ComplaintStatus.pending,
        priority=prio_enum,
        citizen_id=current_user.id,
        location_lat=location_lat,
        location_lng=location_lng,
        location_address=location_address,
        image_url=image_url,
        is_duplicate=is_duplicate,
        duplicate_of=duplicate_of_id,
        created_at=now,
        updated_at=now,
        upvotes=0,
        views=0,
    )
    db.add(new_complaint)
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

    if assign_data.assigned_to:
        staff = db.query(models.User).filter(models.User.id == assign_data.assigned_to).first()
        if not staff:
            raise HTTPException(status_code=404, detail="Staff user not found")
        complaint.assigned_to = assign_data.assigned_to

    complaint.department_id = assign_data.department_id
    complaint.status = models.ComplaintStatus.assigned
    complaint.sla_deadline = datetime.now(timezone.utc) + timedelta(days=dept.sla_days)
    complaint.updated_at = datetime.now(timezone.utc)

    # Log update
    update = models.ComplaintUpdate(
        id=str(uuid.uuid4()),
        complaint_id=complaint.id,
        user_id=current_user.id,
        status=models.ComplaintStatus.assigned,
        comment=f"Assigned to department: {dept.name}",
        created_at=datetime.now(timezone.utc),
    )
    db.add(update)
    db.commit()
    db.refresh(complaint)
    return build_complaint_out(complaint)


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
