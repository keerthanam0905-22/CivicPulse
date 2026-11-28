from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import datetime
from models import UserRole, ComplaintCategory, ComplaintStatus, ComplaintPriority


# ─── Auth / User Schemas ────────────────────────────────────────────────────

class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6)
    full_name: str = Field(..., min_length=2)
    phone: Optional[str] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: str
    email: str
    full_name: str
    role: UserRole
    department_id: Optional[str] = None
    phone: Optional[str] = None
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class UserUpdate(BaseModel):
    role: Optional[UserRole] = None
    department_id: Optional[str] = None
    is_active: Optional[bool] = None
    full_name: Optional[str] = None
    phone: Optional[str] = None


class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserOut


# ─── Department Schemas ──────────────────────────────────────────────────────

class DepartmentOut(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    head_name: Optional[str] = None
    sla_days: int
    created_at: datetime

    model_config = {"from_attributes": True}


# ─── Complaint Schemas ───────────────────────────────────────────────────────

class ComplaintCreate(BaseModel):
    title: str = Field(..., min_length=5, max_length=200)
    description: str = Field(..., min_length=10)
    category: ComplaintCategory
    priority: ComplaintPriority = ComplaintPriority.medium
    location_lat: Optional[float] = None
    location_lng: Optional[float] = None
    location_address: Optional[str] = None


class ComplaintUpdateRequest(BaseModel):
    status: ComplaintStatus
    comment: str = Field(..., min_length=1)


class ComplaintAssignRequest(BaseModel):
    department_id: str
    assigned_to: Optional[str] = None


class ComplaintUpdateOut(BaseModel):
    id: str
    complaint_id: str
    user_id: str
    status: Optional[ComplaintStatus] = None
    comment: str
    created_at: datetime
    user_name: Optional[str] = None

    model_config = {"from_attributes": True}


class EscalationCreate(BaseModel):
    reason: str
    note: Optional[str] = None


class EscalationOut(BaseModel):
    id: str
    complaint_id: str
    staff_id: str
    staff_name: Optional[str] = None
    reason: str
    note: Optional[str] = None
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ComplaintOut(BaseModel):
    id: str
    complaint_id: str
    title: str
    description: str
    category: ComplaintCategory
    status: ComplaintStatus
    priority: ComplaintPriority
    citizen_id: str
    citizen_name: Optional[str] = None
    assigned_to: Optional[str] = None
    assigned_to_name: Optional[str] = None
    department_id: Optional[str] = None
    department_name: Optional[str] = None
    location_lat: Optional[float] = None
    location_lng: Optional[float] = None
    location_address: Optional[str] = None
    image_url: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    resolved_at: Optional[datetime] = None
    sla_deadline: Optional[datetime] = None
    is_duplicate: bool
    duplicate_of: Optional[str] = None
    is_escalated: bool = False
    upvotes: int
    views: int
    updates_history: Optional[List[ComplaintUpdateOut]] = []
    escalations: Optional[List[EscalationOut]] = []

    model_config = {"from_attributes": True}


class ComplaintsListOut(BaseModel):
    items: List[ComplaintOut]
    total: int
    skip: int
    limit: int


class MapPoint(BaseModel):
    id: str
    complaint_id: str
    lat: float
    lng: float
    status: ComplaintStatus
    category: ComplaintCategory
    title: str
    priority: Optional[ComplaintPriority] = None
    location_address: Optional[str] = None
    description: Optional[str] = None

    model_config = {"from_attributes": True}


# ─── Analytics Schemas ───────────────────────────────────────────────────────

class StatusCount(BaseModel):
    status: str
    count: int


class CategoryCount(BaseModel):
    category: str
    count: int


class DepartmentCount(BaseModel):
    name: str
    department: str
    count: int
    total: int
    resolved: int = 0


class AnalyticsSummary(BaseModel):
    total: int
    total_complaints: int
    resolved_complaints: int
    pending_complaints: int
    in_progress_complaints: int
    resolution_rate: float
    avg_resolution_hours: Optional[float] = None
    by_status: dict[str, int]
    by_category: dict[str, int]
    by_department: List[DepartmentCount]
    total_users: int
    total_citizens: int


class TrendPoint(BaseModel):
    date: str
    count: int
    resolved: int = 0


class SLADeptPerformance(BaseModel):
    name: str
    department: str
    total: int
    overdue: int
    on_track: int
    resolved: int


class SLASummary(BaseModel):
    total_active: int
    overdue: int
    on_track: int
    by_department: List[SLADeptPerformance]
