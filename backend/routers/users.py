from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional, List
from database import get_db
import models
import schemas
import auth

router = APIRouter(tags=["users"])


@router.get("/users/", response_model=List[schemas.UserOut])
def list_users(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_staff_or_admin),
    role: Optional[str] = Query(None),
    department_id: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    skip: int = 0,
    limit: int = 100,
):
    q = db.query(models.User)

    if role and isinstance(role, str):
        try:
            q = q.filter(models.User.role == models.UserRole(role))
        except ValueError:
            pass

    if department_id and isinstance(department_id, str):
        q = q.filter(models.User.department_id == department_id)

    if search and isinstance(search, str):
        like = f"%{search}%"
        q = q.filter(
            models.User.full_name.ilike(like) |
            models.User.email.ilike(like)
        )

    users = q.order_by(models.User.created_at.desc()).offset(skip).limit(limit).all()
    return [schemas.UserOut.model_validate(u) for u in users]


@router.put("/users/{user_id}", response_model=schemas.UserOut)
def update_user(
    user_id: str,
    update_data: schemas.UserUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_admin),
):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if update_data.role is not None:
        user.role = update_data.role
        if update_data.role != models.UserRole.staff and update_data.department_id is None:
            user.department_id = None

    if update_data.department_id is not None:
        if update_data.department_id in ["", "none", "null", "undefined"]:
            user.department_id = None
        else:
            dept = db.query(models.Department).filter(models.Department.id == update_data.department_id).first()
            if not dept:
                raise HTTPException(status_code=404, detail="Department not found")
            user.department_id = update_data.department_id

    if update_data.is_active is not None:
        user.is_active = update_data.is_active
    if update_data.full_name is not None:
        user.full_name = update_data.full_name
    if update_data.phone is not None:
        user.phone = update_data.phone

    db.commit()
    db.refresh(user)
    return schemas.UserOut.model_validate(user)


@router.get("/departments/", response_model=List[schemas.DepartmentOut])
def list_departments(db: Session = Depends(get_db)):
    depts = db.query(models.Department).all()
    return [schemas.DepartmentOut.model_validate(d) for d in depts]
