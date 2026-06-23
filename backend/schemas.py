from pydantic import BaseModel, EmailStr
from typing import Optional, List
import datetime

# --- Token Schemas ---
class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    email: Optional[str] = None
    role: Optional[str] = None

# --- User Schemas ---
class UserBase(BaseModel):
    name: str
    email: EmailStr
    role: str = "citizen"

class UserCreate(UserBase):
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(UserBase):
    id: int
    green_credits: int
    xp: int
    level: int
    avatar_url: Optional[str] = None
    created_at: datetime.datetime

    class Config:
        from_attributes = True

# --- Waste Record Schemas ---
class WasteRecordCreate(BaseModel):
    waste_name: str
    category: str
    confidence: float
    material_type: Optional[str] = None
    recyclability: bool
    carbon_impact: float
    disposal_method: Optional[str] = None
    nearby_recycling_method: Optional[str] = None
    estimated_value: float
    upcycling_ideas: Optional[str] = None

class WasteRecordResponse(WasteRecordCreate):
    id: int
    user_id: Optional[int] = None
    image_url: Optional[str] = None
    error_message: Optional[str] = None
    created_at: datetime.datetime

    class Config:
        from_attributes = True

# --- Violation Schemas ---
class ViolationCreate(BaseModel):
    camera_id: str
    location: str
    violation_type: str
    evidence_url: Optional[str] = None

class ViolationReviewRequest(BaseModel):
    status: str  # approved, rejected
    admin_notes: Optional[str] = None

class ViolationResponse(ViolationCreate):
    id: int
    timestamp: datetime.datetime
    status: str
    admin_notes: Optional[str] = None
    reviewed_by: Optional[int] = None
    created_at: datetime.datetime

    class Config:
        from_attributes = True

# --- Smart Dustbin Schemas ---
class SmartBinCreate(BaseModel):
    name: str
    location: str

class SmartBinTelemetry(BaseModel):
    fill_level: float
    weight: float
    temperature: float
    humidity: float
    smoke_level: float
    gas_level: float

class SmartBinResponse(SmartBinCreate):
    id: int
    fill_level: float
    weight: float
    temperature: float
    humidity: float
    smoke_level: float
    gas_level: float
    status: str
    last_updated: datetime.datetime

    class Config:
        from_attributes = True

# --- Building Metric Schemas ---
class BuildingMetricCreate(BaseModel):
    building_name: str
    water_flow: float
    electricity_usage: float
    lights_on: int
    fans_on: int
    ac_on: int
    equipment_on: int

class BuildingMetricResponse(BuildingMetricCreate):
    id: int
    timestamp: datetime.datetime

    class Config:
        from_attributes = True

# --- Reward Schemas ---
class RewardCreate(BaseModel):
    title: str
    description: str
    credit_cost: int
    image_url: Optional[str] = None
    stock: int

class RewardResponse(RewardCreate):
    id: int

    class Config:
        from_attributes = True

class UserRewardResponse(BaseModel):
    id: int
    user_id: int
    reward_id: int
    redeem_code: str
    redeemed_at: datetime.datetime
    reward: RewardResponse

    class Config:
        from_attributes = True

# --- DIY Upload Schemas ---
class DiyUploadCreate(BaseModel):
    title: str
    description: str
    image_url: str

class DiyUploadReview(BaseModel):
    status: str  # approved, rejected
    credits_awarded: int

class DiyUploadResponse(DiyUploadCreate):
    id: int
    user_id: int
    status: str
    credits_awarded: int
    created_at: datetime.datetime

    class Config:
        from_attributes = True

# --- Camera Log Schemas ---
class CameraLogCreate(BaseModel):
    camera_id: str
    location: str
    video_clip_url: Optional[str] = None
    alert_triggered: bool

class CameraLogResponse(CameraLogCreate):
    id: int
    created_at: datetime.datetime

    class Config:
        from_attributes = True
