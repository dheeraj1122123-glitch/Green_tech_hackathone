import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional

from backend.database import get_db
from backend.models import Reward, UserReward, DiyUpload, User
from backend.schemas import RewardResponse, RewardCreate, UserRewardResponse, DiyUploadResponse, DiyUploadCreate, DiyUploadReview
from backend.routers.auth import get_current_user, get_admin_user

router = APIRouter()

@router.get("/list", response_model=List[RewardResponse])
def get_rewards(db: Session = Depends(get_db)):
    rewards = db.query(Reward).all()
    if not rewards:
        # Populate initial rewards if empty
        mock_rewards = [
            Reward(title="Reusable Bamboo Mug", description="Keep your drinks warm sustainably.", credit_cost=100, stock=50),
            Reward(title="10% Discount Eco-Store Coupon", description="Redeem at our eco-friendly partner stores.", credit_cost=50, stock=100),
            Reward(title="Plant A Tree Certificate", description="We will plant a real tree in your name.", credit_cost=250, stock=200),
            Reward(title="Solar Keychain Charger", description="Compact solar battery pack.", credit_cost=500, stock=10)
        ]
        for r in mock_rewards:
            db.add(r)
        db.commit()
        rewards = db.query(Reward).all()
    return rewards

@router.post("/redeem/{reward_id}", response_model=UserRewardResponse)
def redeem_reward(
    reward_id: int, 
    db: Session = Depends(get_db), 
    user: User = Depends(get_current_user)
):
    reward = db.query(Reward).filter(Reward.id == reward_id).first()
    if not reward:
        raise HTTPException(status_code=404, detail="Reward not found")
        
    if reward.stock <= 0:
        raise HTTPException(status_code=400, detail="Reward out of stock")
        
    if user.green_credits < reward.credit_cost:
        raise HTTPException(
            status_code=400, 
            detail=f"Insufficient Green Credits. Need {reward.credit_cost}, you have {user.green_credits}"
        )
        
    # Deduct credits
    user.green_credits -= reward.credit_cost
    reward.stock -= 1
    
    # Generate redemption code
    redeem_code = f"EWR-{uuid.uuid4().hex[:8].upper()}"
    
    user_reward = UserReward(
        user_id=user.id,
        reward_id=reward.id,
        redeem_code=redeem_code
    )
    
    db.add(user_reward)
    db.commit()
    db.refresh(user_reward)
    return user_reward

@router.post("/diy/upload", response_model=DiyUploadResponse)
def upload_diy(
    diy_in: DiyUploadCreate, 
    db: Session = Depends(get_db), 
    user: User = Depends(get_current_user)
):
    diy = DiyUpload(
        user_id=user.id,
        title=diy_in.title,
        description=diy_in.description,
        image_url=diy_in.image_url,
        status="pending"
    )
    db.add(diy)
    db.commit()
    db.refresh(diy)
    return diy

@router.get("/diy/list", response_model=List[DiyUploadResponse])
def list_diy_uploads(db: Session = Depends(get_db)):
    return db.query(DiyUpload).order_by(DiyUpload.created_at.desc()).all()

@router.put("/diy/{diy_id}/review", response_model=DiyUploadResponse)
def review_diy_upload(
    diy_id: int,
    review_in: DiyUploadReview,
    db: Session = Depends(get_db),
    admin: User = Depends(get_admin_user)
):
    diy = db.query(DiyUpload).filter(DiyUpload.id == diy_id).first()
    if not diy:
        raise HTTPException(status_code=404, detail="DIY record not found")
        
    diy.status = review_in.status
    if review_in.status == "approved":
        diy.credits_awarded = review_in.credits_awarded
        
        # Award credits & XP to the builder
        builder = db.query(User).filter(User.id == diy.user_id).first()
        if builder:
            builder.green_credits += review_in.credits_awarded
            builder.xp += review_in.credits_awarded * 6
            builder.level = 1 + (builder.xp // 100)
            
    db.commit()
    db.refresh(diy)
    return diy

@router.get("/leaderboard")
def get_leaderboard(db: Session = Depends(get_db)):
    # Retrieve top citizens sorted by XP / Credits
    top_users = db.query(User).filter(User.role == "citizen").order_by(User.xp.desc()).limit(10).all()
    
    # If leaderboard is empty, insert mock users
    if not top_users:
        mock_citizens = [
            User(name="Aarav Sharma", email="aarav@gmail.com", password_hash="123", role="citizen", green_credits=180, xp=900, level=9),
            User(name="Chloe Davis", email="chloe@gmail.com", password_hash="123", role="citizen", green_credits=150, xp=750, level=7),
            User(name="John Doe", email="john@gmail.com", password_hash="123", role="citizen", green_credits=90, xp=450, level=4),
            User(name="Emily Smith", email="emily@gmail.com", password_hash="123", role="citizen", green_credits=60, xp=300, level=3)
        ]
        for c in mock_citizens:
            db.add(c)
        db.commit()
        top_users = db.query(User).filter(User.role == "citizen").order_by(User.xp.desc()).limit(10).all()
        
    return [
        {
            "rank": idx + 1,
            "name": u.name,
            "level": u.level,
            "xp": u.xp,
            "green_credits": u.green_credits
        }
        for idx, u in enumerate(top_users)
    ]
