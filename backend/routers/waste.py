import os
import json
import uuid
import shutil
import base64
import datetime
import cv2
import numpy as np
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel

from backend.database import get_db
from backend.models import User, WasteRecord, Violation, CameraLog
from backend.schemas import WasteRecordResponse
from backend.ml.inference import WasteClassifier, WASTE_METADATA
from backend.config import settings

def detect_human_face(image_path: str) -> bool:
    """Uses OpenCV's Haar Cascade to detect human faces in an image."""
    try:
        frame = cv2.imread(image_path)
        if frame is None:
            return False
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
        faces = face_cascade.detectMultiScale(gray, 1.1, 4)
        return len(faces) > 0
    except Exception as e:
        print(f"Face detection Haar Cascade error: {e}")
        return False

# Try to import google-generativeai for the reuse assistant
try:
    import google.generativeai as genai
    if settings.GEMINI_API_KEY:
        genai.configure(api_key=settings.GEMINI_API_KEY)
        HAS_GEMINI = True
    else:
        HAS_GEMINI = False
except Exception:
    HAS_GEMINI = False

router = APIRouter()
classifier = WasteClassifier()

# Ensure uploads directory exists
UPLOAD_DIR = "backend/static/uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

# Helper function to get current user (mocked for development, will connect to JWT next)
def get_current_user_optional(db: Session = Depends(get_db)):
    # Return first user or create a default user if none exists
    user = db.query(User).first()
    if not user:
        # Create a default citizen
        user = User(
            name="EcoCitizen",
            email="citizen@ecowatch.org",
            password_hash="pbkdf2_sha256$mocked_hash",
            role="citizen",
            green_credits=150,
            xp=250,
            level=2
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    return user

def generate_diy_ideas_offline(waste_name: str) -> dict:
    """Offline AI Mode fallback for upcycling ideas when Gemini API is offline/unavailable."""
    fallbacks = {
        "Plastic": {
            "diy_ideas": "Plastic Bottle Planter, Self-Watering Garden Pot.",
            "reuse_ideas": "Refill for cleaning detergents or water container.",
            "upcycling_ideas": "Plastic bottle chandelier, bird feeder, pencil holder.",
            "home_decoration_ideas": "Decorative vertical garden panels.",
            "composting_guide": "Not suitable for composting. Plastic does not decompose.",
            "craft_ideas": "Cut out plastic flowers, piggy bank from bottles.",
            "school_project_ideas": "Building a hydraulic arm model using plastic bottles.",
            "money_making_ideas": "Collect and exchange at reverse vending machines (RVM) for deposits.",
            "nearby_recycling_centers": "GreenTech Recycling (2.4 miles), City Center RVM (0.8 miles).",
            "expected_carbon_saving": "1.5 kg CO2 saved.",
            "environmental_benefits": "Keeps plastic out of marine life habitats, reduces landfill volume."
        },
        "Paper": {
            "diy_ideas": "Handmade Recycled Paper, Paper Mache bowls.",
            "reuse_ideas": "Use backside of pages for scrap notes.",
            "upcycling_ideas": "Woven paper baskets, paper beads jewelry.",
            "home_decoration_ideas": "Paper origami decorations, custom gift bags.",
            "composting_guide": "Shred and add as 'brown' carbon rich material to compost piles.",
            "craft_ideas": "Origami animals, decorative storage boxes.",
            "school_project_ideas": "Demonstrate the paper recycling process in class.",
            "money_making_ideas": "Sell clean bulk scrap paper to local paper processing mill.",
            "nearby_recycling_centers": "EcoPaper Mills (4.1 miles), Municipal recycling center.",
            "expected_carbon_saving": "0.8 kg CO2 saved.",
            "environmental_benefits": "Preserves forests, reduces water consumption in pulp manufacturing."
        },
        "Cardboard": {
            "diy_ideas": "Cardboard organizer, cat playhouse.",
            "reuse_ideas": "Shipping boxes, sheet mulch for gardening weed control.",
            "upcycling_ideas": "Desktop file divider, cardboard furniture prototype.",
            "home_decoration_ideas": "Decorative wall mounts, photo frames.",
            "composting_guide": "Wet, shred, and add as brown carbon layer.",
            "craft_ideas": "Miniature castles, storage chest.",
            "school_project_ideas": "Construct a scale model solar cooker out of cardboard and foil.",
            "money_making_ideas": "Sell bulk cardboard boxes to local movers.",
            "nearby_recycling_centers": "EcoBaling Station (3.0 miles).",
            "expected_carbon_saving": "1.0 kg CO2 saved.",
            "environmental_benefits": "Avoids methane generation from decaying cardboard in landfills."
        },
        "Glass": {
            "diy_ideas": "Mason jar herb garden, candle holders.",
            "reuse_ideas": "Storing dry kitchen foods, grains, spices.",
            "upcycling_ideas": "Bottle lamp, mosaic glass mirror tile.",
            "home_decoration_ideas": "Stained glass wind chimes.",
            "composting_guide": "Not compostable.",
            "craft_ideas": "Painted flower vase, decorative lanterns.",
            "school_project_ideas": "Sand filtration model using glass containers.",
            "money_making_ideas": "Sell standard jars to local honey or jam producers.",
            "nearby_recycling_centers": "GlassMelt Industries (5.0 miles).",
            "expected_carbon_saving": "0.3 kg CO2 saved.",
            "environmental_benefits": "Saves energy in melting down raw silica sand."
        },
        "Metal": {
            "diy_ideas": "Tin can desk organizer, hanging planters.",
            "reuse_ideas": "Cookie tins for storing sewing supplies.",
            "upcycling_ideas": "Drink can solar panel heater, wind chimes.",
            "home_decoration_ideas": "Chic candle lantern shadows.",
            "composting_guide": "Not compostable.",
            "craft_ideas": "Decorative cookie cutters, mini metal sculpture.",
            "school_project_ideas": "Electrode batteries using soda cans.",
            "money_making_ideas": "Sell to local scrap yard for weight cash.",
            "nearby_recycling_centers": "Sellers Scrap Metal Yard (1.5 miles).",
            "expected_carbon_saving": "2.1 kg CO2 saved.",
            "environmental_benefits": "Saves up to 95% of energy required to refine aluminum from raw bauxite."
        }
    }
    
    # Generic default for unspecified waste
    default = {
        "diy_ideas": f"DIY project using {waste_name}.",
        "reuse_ideas": "Clean and re-purpose for household storage.",
        "upcycling_ideas": f"Create art crafts with {waste_name}.",
        "home_decoration_ideas": "Minimalist eco decoration.",
        "composting_guide": "Check if organic. If non-organic, dispose in corresponding bins.",
        "craft_ideas": "Create handmade items for gifting.",
        "school_project_ideas": "Science models showing environmental sustainability.",
        "money_making_ideas": "Deposit at municipality smart collection center for Green Credits.",
        "nearby_recycling_centers": "Municipal Eco Depot (1.8 miles).",
        "expected_carbon_saving": "0.5 kg CO2 saved.",
        "environmental_benefits": "Reduces garbage accumulation and offsets carbon emissions."
    }
    
    # Simple matching based on name substring
    for key, val in fallbacks.items():
        if key.lower() in waste_name.lower():
            return val
    return default

def generate_diy_ideas_gemini(waste_name: str) -> dict:
    """Invokes Gemini LLM to generate rich upcycling/composting/reuse ideas."""
    prompt = f"""
    You are an expert Sustainability Assistant.
    Provide creative, detailed upcycling and recycling recommendations for: '{waste_name}'.
    Return your response strictly as a JSON object with these EXACT keys:
    "diy_ideas", "reuse_ideas", "upcycling_ideas", "home_decoration_ideas", "composting_guide", "craft_ideas", "school_project_ideas", "money_making_ideas", "nearby_recycling_centers", "expected_carbon_saving", "environmental_benefits".
    Keep descriptions detailed but clear.
    """
    try:
        model = genai.GenerativeModel("gemini-1.5-flash")
        response = model.generate_content(prompt)
        # Parse the JSON response
        text = response.text.strip()
        # Find JSON boundaries if markdown formatting is present
        start_idx = text.find("{")
        end_idx = text.rfind("}") + 1
        if start_idx != -1 and end_idx != -1:
            return json.loads(text[start_idx:end_idx])
        return json.loads(text)
    except Exception as e:
        print(f"Gemini LLM error: {e}. Falling back to rule-based recommendations.")
        return generate_diy_ideas_offline(waste_name)

@router.post("/classify", response_model=WasteRecordResponse)
async def classify_waste(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user_optional)
):
    # Save uploaded file
    file_ext = os.path.splitext(file.filename)[1]
    unique_filename = f"{uuid.uuid4()}{file_ext}"
    file_path = os.path.join(UPLOAD_DIR, unique_filename)
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    # Classify the image with the trained TrashNet model. Do not fabricate a result
    # if the model is missing or inference fails.
    try:
        classification = classifier.classify_image(file_path)
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Image classification failed: {str(e)}")
    waste_name = classification["waste_name"]
    
    # Generate reuse suggestions via Gemini LLM or Local rules engine
    if HAS_GEMINI:
        suggestions = generate_diy_ideas_gemini(waste_name)
    else:
        suggestions = generate_diy_ideas_offline(waste_name)
        
    # Add credits and XP if user is logged in
    if user:
        points_awarded = 10 if classification["recyclability"] else 2
        user.green_credits += points_awarded
        user.xp += points_awarded * 5
        # Calculate level up (every 100 XP is a level)
        new_level = 1 + (user.xp // 100)
        user.level = new_level
        
    # Store record in database
    db_record = WasteRecord(
        user_id=user.id if user else None,
        image_url=f"/static/uploads/{unique_filename}",
        waste_name=waste_name,
        category=classification["category"],
        confidence=classification["confidence"],
        material_type=classification["material_type"],
        recyclability=classification["recyclability"],
        carbon_impact=classification["carbon_impact"],
        disposal_method=classification["disposal_method"],
        nearby_recycling_method=classification["nearby_recycling_method"],
        estimated_value=classification["estimated_value"],
        upcycling_ideas=json.dumps(suggestions)
    )
    
    db.add(db_record)
    db.commit()
    db.refresh(db_record)
    
    return db_record

@router.get("/history", response_model=List[WasteRecordResponse])
def get_classification_history(
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user_optional)
):
    if not user:
        raise HTTPException(status_code=401, detail="User not authenticated")
    return db.query(WasteRecord).filter(WasteRecord.user_id == user.id).order_by(WasteRecord.created_at.desc()).all()

# --- Real-Time In-Memory Frame Detector Endpoint ---
from pydantic import BaseModel
import base64
import cv2
import numpy as np
from backend.ml.inference import ObjectDetector
from backend.models import Violation, CameraLog

# Initialize YOLOv8 tracker instance
yolo_detector = ObjectDetector()

class FramePayload(BaseModel):
    image_b64: str
    camera_id: str = "CAM-WEB"
    location: str = "Live Web Feed"
    frame_count: int = 0

@router.post("/detect-frame")
def detect_live_frame(payload: FramePayload, db: Session = Depends(get_db)):
    try:
        # Extract base64 image data
        if "," in payload.image_b64:
            header, encoded = payload.image_b64.split(",", 1)
        else:
            encoded = payload.image_b64
            
        decoded_bytes = base64.b64decode(encoded)
        np_arr = np.frombuffer(decoded_bytes, np.uint8)
        frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        
        if frame is None:
            raise HTTPException(status_code=400, detail="Invalid image encoding")
            
        # Run YOLO detection
        results = yolo_detector.detect_frame(frame, payload.frame_count)
        
        # Check if violation happened
        violation_check = yolo_detector.check_littering_event(results["boxes"])
        if violation_check["violation_detected"]:
            # Auto log real violation ticket in DB for admin review
            violation = Violation(
                camera_id=payload.camera_id,
                location=payload.location,
                violation_type=f"Automated Alert: {violation_check['type']} ({violation_check['label']})",
                timestamp=datetime.datetime.utcnow(),
                evidence_url=f"data:image/jpeg;base64,{encoded}",
                status="pending"
            )
            db.add(violation)
            db.commit()
            results["violation_logged"] = True
            results["violation_details"] = violation_check
        else:
            results["violation_logged"] = False
            
        return results
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Frame processing failed: {str(e)}")
