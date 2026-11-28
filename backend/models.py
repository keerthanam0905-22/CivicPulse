import enum
from sqlalchemy import (
    Column, String, Boolean, Integer, Float, DateTime, ForeignKey, Enum, Text
)
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from database import Base


class UserRole(str, enum.Enum):
    citizen = "citizen"
    admin = "admin"
    staff = "staff"


class ComplaintCategory(str, enum.Enum):
    road_damage = "road_damage"
    water_supply = "water_supply"
    electricity = "electricity"
    sanitation = "sanitation"
    public_safety = "public_safety"
    parks_recreation = "parks_recreation"
    noise_complaint = "noise_complaint"
    illegal_construction = "illegal_construction"
    animal_control = "animal_control"
    other = "other"


class ComplaintStatus(str, enum.Enum):
    pending = "pending"
    assigned = "assigned"
    in_progress = "in_progress"
    resolved = "resolved"
    closed = "closed"
    rejected = "rejected"


class ComplaintPriority(str, enum.Enum):
    low = "low"
    medium = "medium"
    high = "high"
    critical = "critical"


class Department(Base):
    __tablename__ = "departments"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)
    description = Column(Text, nullable=True)
    head_name = Column(String, nullable=True)
    sla_days = Column(Integer, default=7)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    users = relationship("User", back_populates="department")
    complaints = relationship("Complaint", back_populates="department")


class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String, nullable=False)
    role = Column(Enum(UserRole), default=UserRole.citizen, nullable=False)
    department_id = Column(String, ForeignKey("departments.id"), nullable=True)
    phone = Column(String, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    department = relationship("Department", back_populates="users")
    complaints_filed = relationship("Complaint", foreign_keys="Complaint.citizen_id", back_populates="citizen")
    complaints_assigned = relationship("Complaint", foreign_keys="Complaint.assigned_to", back_populates="assignee")
    updates = relationship("ComplaintUpdate", back_populates="user")
    notifications = relationship("Notification", back_populates="user")


class Complaint(Base):
    __tablename__ = "complaints"

    id = Column(String, primary_key=True, index=True)
    complaint_id = Column(String, unique=True, index=True, nullable=False)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=False)
    category = Column(Enum(ComplaintCategory), nullable=False)
    status = Column(Enum(ComplaintStatus), default=ComplaintStatus.pending, nullable=False)
    priority = Column(Enum(ComplaintPriority), default=ComplaintPriority.medium, nullable=False)

    citizen_id = Column(String, ForeignKey("users.id"), nullable=False)
    assigned_to = Column(String, ForeignKey("users.id"), nullable=True)
    department_id = Column(String, ForeignKey("departments.id"), nullable=True)

    location_lat = Column(Float, nullable=True)
    location_lng = Column(Float, nullable=True)
    location_address = Column(String, nullable=True)

    image_url = Column(String, nullable=True)

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
    resolved_at = Column(DateTime, nullable=True)
    sla_deadline = Column(DateTime, nullable=True)

    is_duplicate = Column(Boolean, default=False)
    duplicate_of = Column(String, nullable=True)
    is_escalated = Column(Boolean, default=False)

    upvotes = Column(Integer, default=0)
    views = Column(Integer, default=0)

    citizen = relationship("User", foreign_keys=[citizen_id], back_populates="complaints_filed")
    assignee = relationship("User", foreign_keys=[assigned_to], back_populates="complaints_assigned")
    department = relationship("Department", back_populates="complaints")
    updates_history = relationship("ComplaintUpdate", back_populates="complaint")
    escalations = relationship("Escalation", back_populates="complaint", cascade="all, delete-orphan", order_by="desc(Escalation.created_at)")


class Escalation(Base):
    __tablename__ = "escalations"

    id = Column(String, primary_key=True, index=True)
    complaint_id = Column(String, ForeignKey("complaints.id"), nullable=False)
    staff_id = Column(String, ForeignKey("users.id"), nullable=False)
    reason = Column(String, nullable=False)
    note = Column(Text, nullable=True)
    status = Column(String, default="pending_review", nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    complaint = relationship("Complaint", back_populates="escalations")
    staff = relationship("User")


class ComplaintUpdate(Base):
    __tablename__ = "complaint_updates"

    id = Column(String, primary_key=True, index=True)
    complaint_id = Column(String, ForeignKey("complaints.id"), nullable=False)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    status = Column(Enum(ComplaintStatus), nullable=True)
    comment = Column(Text, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    complaint = relationship("Complaint", back_populates="updates_history")
    user = relationship("User", back_populates="updates")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    title = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="notifications")
