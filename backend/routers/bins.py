import datetime
import math
from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect, HTTPException
from sqlalchemy.orm import Session
from typing import List, Dict

from backend.database import get_db
from backend.models import SmartBin, User
from backend.schemas import SmartBinResponse, SmartBinCreate
from backend.routers.auth import get_current_user

router = APIRouter()

# Connection manager to track active WebSockets for live telemetry
class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, List[WebSocket]] = {}

    async def connect(self, bin_id: str, websocket: WebSocket):
        await websocket.accept()
        if bin_id not in self.active_connections:
            self.active_connections[bin_id] = []
        self.active_connections[bin_id].append(websocket)

    def disconnect(self, bin_id: str, websocket: WebSocket):
        if bin_id in self.active_connections:
            self.active_connections[bin_id].remove(websocket)
            if not self.active_connections[bin_id]:
                del self.active_connections[bin_id]

    async def broadcast_to_bin_listeners(self, bin_id: str, message: dict):
        if bin_id in self.active_connections:
            for connection in self.active_connections[bin_id]:
                try:
                    await connection.send_json(message)
                except Exception:
                    pass

manager = ConnectionManager()

# Haversine formula to find nearest empty/online bin
def calculate_distance(lat1, lon1, lat2, lon2):
    # R = 6371 km
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat/2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon/2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
    return 6371.0 * c # km

@router.get("/list", response_model=List[SmartBinResponse])
def get_bins(db: Session = Depends(get_db)):
    # Initialize some mock smart bins if database is empty
    bins = db.query(SmartBin).all()
    if not bins:
        mock_bins = [
            SmartBin(name="Smart Bin Green-01", location="12.9716,77.5946", fill_level=42.0, weight=12.4, status="online"),
            SmartBin(name="Smart Bin Tech-04", location="12.9750,77.5990", fill_level=88.0, weight=28.1, status="full"),
            SmartBin(name="Smart Bin Residential-02", location="12.9680,77.5910", fill_level=15.0, weight=4.0, status="online")
        ]
        for b in mock_bins:
            db.add(b)
        db.commit()
        bins = db.query(SmartBin).all()
    return bins

@router.post("/create", response_model=SmartBinResponse)
def create_bin(bin_in: SmartBinCreate, db: Session = Depends(get_db)):
    db_bin = SmartBin(
        name=bin_in.name,
        location=bin_in.location,
        fill_level=0.0,
        weight=0.0,
        status="online"
    )
    db.add(db_bin)
    db.commit()
    db.refresh(db_bin)
    return db_bin

@router.get("/nearest/{bin_id}", response_model=List[SmartBinResponse])
def get_nearest_empty_bins(bin_id: int, db: Session = Depends(get_db)):
    target_bin = db.query(SmartBin).filter(SmartBin.id == bin_id).first()
    if not target_bin:
        raise HTTPException(status_code=404, detail="Bin not found")
        
    try:
        t_lat, t_lon = map(float, target_bin.location.split(","))
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid location format in target bin")
        
    all_bins = db.query(SmartBin).filter(SmartBin.id != bin_id).all()
    nearest_bins = []
    
    for b in all_bins:
        try:
            b_lat, b_lon = map(float, b.location.split(","))
            dist = calculate_distance(t_lat, t_lon, b_lat, b_lon)
            # Filter online bins that are less than 80% full
            if b.status == "online" and b.fill_level < 80.0:
                nearest_bins.append((dist, b))
        except ValueError:
            continue
            
    # Sort by distance
    nearest_bins.sort(key=lambda x: x[0])
    return [b for dist, b in nearest_bins[:3]]

@router.websocket("/ws/{bin_id}")
async def websocket_endpoint(websocket: WebSocket, bin_id: str):
    await manager.connect(bin_id, websocket)
    db = next(get_db())
    
    try:
        while True:
            # Receive dictionary from the hardware / UI simulator
            # Example JSON: {"fill_level": 75.2, "weight": 14.8, "temperature": 28.5, "humidity": 60.1, "smoke_level": 12.0, "gas_level": 8.0, "pir_motion": true}
            data = await websocket.receive_json()
            
            # Find the bin inside the database
            bin_record = db.query(SmartBin).filter(SmartBin.id == int(bin_id)).first()
            if bin_record:
                bin_record.fill_level = data.get("fill_level", bin_record.fill_level)
                bin_record.weight = data.get("weight", bin_record.weight)
                bin_record.temperature = data.get("temperature", bin_record.temperature)
                bin_record.humidity = data.get("humidity", bin_record.humidity)
                bin_record.smoke_level = data.get("smoke_level", bin_record.smoke_level)
                bin_record.gas_level = data.get("gas_level", bin_record.gas_level)
                
                # Check critical conditions: high gas / smoke
                if bin_record.smoke_level > 300.0 or bin_record.temperature > 55.0:
                    bin_record.status = "critical"
                elif bin_record.fill_level >= 85.0:
                    bin_record.status = "full"
                else:
                    bin_record.status = "online"
                    
                bin_record.last_updated = datetime.datetime.utcnow()
                db.commit()
                db.refresh(bin_record)
                
                # Dynamic prediction of overflow
                # If fill level is rising, estimate time remaining (mock simple projection)
                fill_rate = data.get("fill_rate", 2.5) # percent fill rate per hour
                hours_to_overflow = max(0.0, (100.0 - bin_record.fill_level) / fill_rate) if fill_rate > 0 else 999.0
                
                broadcast_data = {
                    "bin_id": bin_record.id,
                    "name": bin_record.name,
                    "fill_level": bin_record.fill_level,
                    "weight": bin_record.weight,
                    "temperature": bin_record.temperature,
                    "humidity": bin_record.humidity,
                    "smoke_level": bin_record.smoke_level,
                    "gas_level": bin_record.gas_level,
                    "status": bin_record.status,
                    "hours_to_overflow": round(hours_to_overflow, 1),
                    "automatic_lid_opened": data.get("pir_motion", False)
                }
                
                # Broadcast the live telemetry back to all listening clients (Dashboards)
                await manager.broadcast_to_bin_listeners(bin_id, broadcast_data)
                
    except WebSocketDisconnect:
        manager.disconnect(bin_id, websocket)
        db.close()
    except Exception as e:
        print(f"WebSocket error on bin {bin_id}: {e}")
        manager.disconnect(bin_id, websocket)
        db.close()
