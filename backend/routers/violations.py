import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional

from backend.database import get_db
from backend.models import Violation, User, CameraLog
from backend.schemas import ViolationCreate, ViolationResponse, ViolationReviewRequest, CameraLogResponse, CameraLogCreate
from backend.routers.auth import get_admin_user, get_current_user

router = APIRouter()

@router.post("/report", response_model=ViolationResponse)
def report_violation(violation_in: ViolationCreate, db: Session = Depends(get_db)):
    # Create violation entry
    violation = Violation(
        camera_id=violation_in.camera_id,
        location=violation_in.location,
        violation_type=violation_in.violation_type,
        timestamp=datetime.datetime.utcnow(),
        evidence_url=violation_in.evidence_url or "/static/evidence/placeholder.jpg",
        status="pending"
    )
    
    # Store camera log record too
    log_entry = CameraLog(
        camera_id=violation_in.camera_id,
        location=violation_in.location,
        video_clip_url=violation_in.evidence_url,
        alert_triggered=True
    )
    db.add(log_entry)
    db.add(violation)
    db.commit()
    db.refresh(violation)
    
    # Simulates playing voice warning on the edge speaker, sending alert push notification
    print(f"[EDGE WARNING] Camera {violation.camera_id} at {violation.location} played: 'Please do not litter here. Retaining video evidence for administrative review.'")
    return violation

@router.get("/list", response_model=List[ViolationResponse])
def get_violations(
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user) # Accessible to citizens (their profile logs) & admins
):
    query = db.query(Violation)
    if status_filter:
        query = query.filter(Violation.status == status_filter)
        
    return query.order_by(Violation.timestamp.desc()).all()

@router.put("/{violation_id}/review", response_model=ViolationResponse)
def review_violation(
    violation_id: int,
    review_in: ViolationReviewRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_admin_user)
):
    violation = db.query(Violation).filter(Violation.id == violation_id).first()
    if not violation:
        raise HTTPException(status_code=404, detail="Violation record not found")
        
    violation.status = review_in.status
    violation.admin_notes = review_in.admin_notes
    violation.reviewed_by = admin.id
    db.commit()
    db.refresh(violation)
    return violation

@router.get("/camera-logs", response_model=List[CameraLogResponse])
def get_camera_logs(db: Session = Depends(get_db), admin: User = Depends(get_admin_user)):
    return db.query(CameraLog).order_by(CameraLog.created_at.desc()).limit(100).all()
