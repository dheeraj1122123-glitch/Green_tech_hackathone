from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime, Boolean, Text
from sqlalchemy.orm import relationship
import datetime
from backend.database import Base

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role = Column(String, default="citizen") # citizen, admin, government
    green_credits = Column(Integer, default=0)
    xp = Column(Integer, default=0)
    level = Column(Integer, default=1)
    avatar_url = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    waste_records = relationship("WasteRecord", back_populates="user")
    diy_uploads = relationship("DiyUpload", back_populates="user")
    user_rewards = relationship("UserReward", back_populates="user")

class WasteRecord(Base):
    __tablename__ = "waste_records"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    image_url = Column(String, nullable=True)
    waste_name = Column(String, nullable=False) # e.g., Plastic Bottle
    category = Column(String, nullable=False)    # e.g., Plastic, Paper, Glass, Metal, Organic, Hazard
    confidence = Column(Float, default=1.0)
    material_type = Column(String, nullable=True)
    recyclability = Column(Boolean, default=True)
    carbon_impact = Column(Float, default=0.0)    # carbon footprint in kg CO2 saved
    disposal_method = Column(Text, nullable=True)
    nearby_recycling_method = Column(Text, nullable=True)
    estimated_value = Column(Float, default=0.0) # in USD / local currency
    upcycling_ideas = Column(Text, nullable=True)  # JSON or text containing DIY reuse plans
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    user = relationship("User", back_populates="waste_records")

class Violation(Base):
    __tablename__ = "violations"
    
    id = Column(Integer, primary_key=True, index=True)
    camera_id = Column(String, nullable=False)
    location = Column(String, nullable=False)
    violation_type = Column(String, nullable=False)  # littering, spitting, etc.
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
    evidence_url = Column(String, nullable=True)
    status = Column(String, default="pending")  # pending, approved, rejected
    admin_notes = Column(Text, nullable=True)
    reviewed_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class SmartBin(Base):
    __tablename__ = "smart_bins"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    location = Column(String, nullable=False)
    fill_level = Column(Float, default=0.0)      # Percentage filled (0 to 100)
    weight = Column(Float, default=0.0)          # kg
    temperature = Column(Float, default=25.0)     # Celsius
    humidity = Column(Float, default=50.0)        # Percentage
    smoke_level = Column(Float, default=0.0)      # PPM
    gas_level = Column(Float, default=0.0)        # PPM
    status = Column(String, default="online")     # online, offline, full, critical
    last_updated = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

class BuildingMetric(Base):
    __tablename__ = "building_metrics"
    
    id = Column(Integer, primary_key=True, index=True)
    building_name = Column(String, nullable=False)
    water_flow = Column(Float, default=0.0)       # liters/min
    electricity_usage = Column(Float, default=0.0) # kWh
    lights_on = Column(Integer, default=0)
    fans_on = Column(Integer, default=0)
    ac_on = Column(Integer, default=0)
    equipment_on = Column(Integer, default=0)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)

class Reward(Base):
    __tablename__ = "rewards"
    
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=False)
    credit_cost = Column(Integer, nullable=False)
    image_url = Column(String, nullable=True)
    stock = Column(Integer, default=100)

    user_rewards = relationship("UserReward", back_populates="reward")

class UserReward(Base):
    __tablename__ = "user_rewards"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    reward_id = Column(Integer, ForeignKey("rewards.id"), nullable=False)
    redeem_code = Column(String, nullable=False)
    redeemed_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    user = relationship("User", back_populates="user_rewards")
    reward = relationship("Reward", back_populates="user_rewards")

class DiyUpload(Base):
    __tablename__ = "diy_uploads"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    image_url = Column(String, nullable=False)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=False)
    status = Column(String, default="pending")  # pending, approved, rejected
    credits_awarded = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    user = relationship("User", back_populates="diy_uploads")

class CameraLog(Base):
    __tablename__ = "camera_logs"
    
    id = Column(Integer, primary_key=True, index=True)
    camera_id = Column(String, nullable=False)
    location = Column(String, nullable=False)
    video_clip_url = Column(String, nullable=True)
    alert_triggered = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
