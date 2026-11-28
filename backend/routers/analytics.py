from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List
from datetime import datetime, timezone, timedelta

from database import get_db
import models
import schemas
import auth

router = APIRouter(tags=["analytics"])


def to_utc(dt):
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


@router.get("/analytics/summary", response_model=schemas.AnalyticsSummary)
def analytics_summary(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_staff_or_admin),
):
    total = db.query(models.Complaint).count()
    resolved = db.query(models.Complaint).filter(
        models.Complaint.status.in_([models.ComplaintStatus.resolved, models.ComplaintStatus.closed])
    ).count()
    pending = db.query(models.Complaint).filter(
        models.Complaint.status == models.ComplaintStatus.pending
    ).count()
    in_progress = db.query(models.Complaint).filter(
        models.Complaint.status == models.ComplaintStatus.in_progress
    ).count()

    resolution_rate = round((resolved / total * 100), 2) if total > 0 else 0.0

    # Average resolution time (hours)
    avg_hours = None
    resolved_complaints = db.query(models.Complaint).filter(
        models.Complaint.resolved_at.isnot(None),
        models.Complaint.created_at.isnot(None),
    ).all()
    if resolved_complaints:
        total_seconds = sum(
            (c.resolved_at - c.created_at).total_seconds()
            for c in resolved_complaints
            if c.resolved_at and c.created_at
        )
        avg_hours = round(total_seconds / len(resolved_complaints) / 3600, 2)

    # By status
    by_status_raw = db.query(models.Complaint.status, func.count(models.Complaint.id)).group_by(models.Complaint.status).all()
    by_status = {s.value: c for s, c in by_status_raw}

    # By category
    by_cat_raw = db.query(models.Complaint.category, func.count(models.Complaint.id)).group_by(models.Complaint.category).all()
    by_category = {cat.value: c for cat, c in by_cat_raw}

    # By department
    depts = db.query(models.Department).all()
    by_department = []
    for dept in depts:
        dept_total = db.query(models.Complaint).filter(models.Complaint.department_id == dept.id).count()
        dept_resolved = db.query(models.Complaint).filter(
            models.Complaint.department_id == dept.id,
            models.Complaint.status.in_([models.ComplaintStatus.resolved, models.ComplaintStatus.closed]),
        ).count()
        by_department.append(schemas.DepartmentCount(
            name=dept.name,
            department=dept.name,
            count=dept_total,
            total=dept_total,
            resolved=dept_resolved,
        ))

    total_users = db.query(models.User).count()
    total_citizens = db.query(models.User).filter(models.User.role == models.UserRole.citizen).count()

    return schemas.AnalyticsSummary(
        total=total,
        total_complaints=total,
        resolved_complaints=resolved,
        pending_complaints=pending,
        in_progress_complaints=in_progress,
        resolution_rate=resolution_rate,
        avg_resolution_hours=avg_hours,
        by_status=by_status,
        by_category=by_category,
        by_department=by_department,
        total_users=total_users,
        total_citizens=total_citizens,
    )


@router.get("/analytics/trends", response_model=List[schemas.TrendPoint])
def analytics_trends(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_staff_or_admin),
):
    now = datetime.now(timezone.utc)
    start = now - timedelta(days=30)
    complaints = db.query(models.Complaint).filter(models.Complaint.created_at >= start).all()

    counts: dict[str, int] = {}
    resolved_counts: dict[str, int] = {}
    for c in complaints:
        day = c.created_at.strftime("%Y-%m-%d")
        counts[day] = counts.get(day, 0) + 1
        if c.status in [models.ComplaintStatus.resolved, models.ComplaintStatus.closed]:
            resolved_counts[day] = resolved_counts.get(day, 0) + 1

    # Fill all 30 days
    result = []
    for i in range(30):
        day = (start + timedelta(days=i)).strftime("%Y-%m-%d")
        result.append(schemas.TrendPoint(date=day, count=counts.get(day, 0), resolved=resolved_counts.get(day, 0)))
    return result


@router.get("/analytics/sla", response_model=schemas.SLASummary)
def analytics_sla(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_staff_or_admin),
):
    now = datetime.now(timezone.utc)
    active_statuses = [
        models.ComplaintStatus.pending,
        models.ComplaintStatus.assigned,
        models.ComplaintStatus.in_progress,
    ]
    active = db.query(models.Complaint).filter(models.Complaint.status.in_(active_statuses)).all()

    total_active = len(active)
    overdue = sum(1 for c in active if c.sla_deadline and to_utc(c.sla_deadline) < now)
    on_track = sum(1 for c in active if c.sla_deadline is None or to_utc(c.sla_deadline) >= now)

    # By department
    depts = db.query(models.Department).all()
    by_dept = []
    for dept in depts:
        dept_active = [c for c in active if c.department_id == dept.id]
        dept_resolved = db.query(models.Complaint).filter(
            models.Complaint.department_id == dept.id,
            models.Complaint.status.in_([models.ComplaintStatus.resolved, models.ComplaintStatus.closed]),
        ).count()
        dept_overdue = sum(1 for c in dept_active if c.sla_deadline and to_utc(c.sla_deadline) < now)
        dept_on_track = len(dept_active) - dept_overdue
        by_dept.append(schemas.SLADeptPerformance(
            name=dept.name,
            department=dept.name,
            total=len(dept_active),
            overdue=dept_overdue,
            on_track=dept_on_track,
            resolved=dept_resolved,
        ))

    return schemas.SLASummary(
        total_active=total_active,
        overdue=overdue,
        on_track=on_track,
        by_department=by_dept,
    )
