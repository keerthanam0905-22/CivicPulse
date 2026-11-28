from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import datetime
from models import (
    UserRole, ComplaintCategory, ComplaintStatus, ComplaintPriority,
    AssignmentAction, MediaType, MediaStatus
)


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
    citizen_id: Optional[str] = None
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


class ComplaintAssignmentOut(BaseModel):
    id: str
    complaint_id: str
    assigned_by: Optional[str] = None
    assigned_by_name: Optional[str] = None
    previous_department_id: Optional[str] = None
    previous_department_name: Optional[str] = None
    new_department_id: str
    new_department_name: Optional[str] = None
    previous_assigned_to: Optional[str] = None
    previous_assigned_to_name: Optional[str] = None
    new_assigned_to: Optional[str] = None
    new_assigned_to_name: Optional[str] = None
    action_type: AssignmentAction
    notes: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class ComplaintMediaOut(BaseModel):
    id: str
    complaint_id: str
    media_type: MediaType
    file_url: str
    thumbnail_url: Optional[str] = None
    storage_key: Optional[str] = None
    original_filename: Optional[str] = None
    file_size: Optional[int] = None
    mime_type: Optional[str] = None
    duration_seconds: Optional[float] = None
    status: MediaStatus
    error_message: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class PresignRequest(BaseModel):
    filename: str
    content_type: str
    file_size: int
    complaint_id: Optional[str] = None


class PresignResponse(BaseModel):
    upload_url: str
    access_url: str
    storage_key: str
    method: str = "PUT"
    headers: dict[str, str] = {}
    max_file_size: int


class MediaVerificationRequest(BaseModel):
    storage_key: str
    expected_size: Optional[int] = None
    original_filename: Optional[str] = None
    media_type: MediaType = MediaType.image


class ComplaintOut(BaseModel):
    id: str
    complaint_id: str
    report_id: Optional[str] = None
    master_issue_id: Optional[str] = None
    title: str
    description: str
    category: ComplaintCategory
    status: ComplaintStatus
    priority: ComplaintPriority
    citizen_id: str
    citizen_name: Optional[str] = None
    citizen_unique_id: Optional[str] = None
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
    duplicate_confidence: Optional[float] = None
    is_escalated: bool = False
    upvotes: int
    views: int
    updates_history: Optional[List[ComplaintUpdateOut]] = []
    escalations: Optional[List[EscalationOut]] = []
    media_attachments: Optional[List[ComplaintMediaOut]] = []
    assignment_history: Optional[List[ComplaintAssignmentOut]] = []
    merged_reports_count: Optional[int] = 0

    model_config = {"from_attributes": True}


class ComplaintMergeRequest(BaseModel):
    secondary_complaint_ids: List[str]
    reason: Optional[str] = "Identified as duplicate physical issue"


class ComplaintUnmergeRequest(BaseModel):
    reason: Optional[str] = "Separated from Master Issue"


class MasterIssueOut(BaseModel):
    master_issue_id: str
    primary_complaint_id: str
    title: str
    category: ComplaintCategory
    status: ComplaintStatus
    total_reports: int
    reports: List[ComplaintOut] = []


class DuplicateCheckRequest(BaseModel):
    title: str
    description: str
    category: ComplaintCategory
    location_lat: Optional[float] = None
    location_lng: Optional[float] = None


class DuplicateCheckResponse(BaseModel):
    is_duplicate: bool
    duplicate_of: Optional[str] = None
    duplicate_confidence: Optional[float] = None
    matching_complaint: Optional[ComplaintOut] = None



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
