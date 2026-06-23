import datetime
import numpy as np
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Dict

from backend.database import get_db
from backend.models import BuildingMetric, User
from backend.schemas import BuildingMetricResponse, BuildingMetricCreate
from backend.routers.auth import get_current_user

router = APIRouter()

@router.post("/telemetry", response_model=BuildingMetricResponse)
def post_building_telemetry(metric_in: BuildingMetricCreate, db: Session = Depends(get_db)):
    metric = BuildingMetric(
        building_name=metric_in.building_name,
        water_flow=metric_in.water_flow,
        electricity_usage=metric_in.electricity_usage,
        lights_on=metric_in.lights_on,
        fans_on=metric_in.fans_on,
        ac_on=metric_in.ac_on,
        equipment_on=metric_in.equipment_on,
        timestamp=datetime.datetime.utcnow()
    )
    db.add(metric)
    db.commit()
    db.refresh(metric)
    
    # Check for energy/water leak alerts
    alerts = []
    if metric.water_flow > 15.0: # flow threshold suggesting leaks
        alerts.append("ALERT: Water Flow rate exceeds normal threshold. Water leakage detected in Block C.")
    if metric.lights_on > 5 and datetime.datetime.now().hour > 20: # night hours
        alerts.append(f"WARNING: {metric.lights_on} lights left ON in unoccupied building zones after hours.")
        
    for alert in alerts:
        print(f"[BUILDING MONITOR] {alert}")
        
    return metric

@router.get("/metrics", response_model=List[BuildingMetricResponse])
def get_building_metrics(building_name: str, db: Session = Depends(get_db)):
    metrics = db.query(BuildingMetric).filter(BuildingMetric.building_name == building_name).order_by(BuildingMetric.timestamp.desc()).limit(50).all()
    
    # Initialize some mock building metrics if empty
    if not metrics:
        now = datetime.datetime.utcnow()
        for i in range(24, 0, -1):
            timestamp = now - datetime.timedelta(hours=i)
            # Create a sinusoidal resource usage curve
            hour_factor = math.sin((timestamp.hour / 24.0) * 2 * math.pi)
            water = max(1.0, 5.0 + 3.0 * hour_factor)
            electricity = max(0.5, 12.0 + 8.0 * hour_factor)
            
            db.add(BuildingMetric(
                building_name=building_name,
                water_flow=water,
                electricity_usage=electricity,
                lights_on=int(4 + 3 * hour_factor),
                fans_on=int(6 + 2 * hour_factor),
                ac_on=int(2 + 2 * hour_factor),
                equipment_on=1,
                timestamp=timestamp
            ))
        db.commit()
        metrics = db.query(BuildingMetric).filter(BuildingMetric.building_name == building_name).order_by(BuildingMetric.timestamp.desc()).limit(50).all()
        
    return metrics

import math

@router.get("/predict")
def predict_future_consumption(building_name: str, db: Session = Depends(get_db)):
    metrics = db.query(BuildingMetric).filter(BuildingMetric.building_name == building_name).order_by(BuildingMetric.timestamp.desc()).limit(100).all()
    
    if not metrics:
        return {"error": "Insufficient data to train forecasting model"}
        
    # Standard time series forecasting simulation
    elec_usage = [m.electricity_usage for m in metrics]
    water_usage = [m.water_flow * 60 for m in metrics] # convert flow to hourly usage
    
    # Perform linear extrapolation/regression for the next 30 days
    # Using numpy slope prediction
    x = np.arange(len(elec_usage))
    elec_slope, elec_intercept = np.polyfit(x, elec_usage, 1)
    water_slope, water_intercept = np.polyfit(x, water_usage, 1)
    
    # Predict next 30 days
    predicted_elec_monthly = max(100.0, float(sum(elec_usage) / len(elec_usage) * 24 * 30 + (elec_slope * 30)))
    predicted_water_monthly = max(500.0, float(sum(water_usage) / len(water_usage) * 24 * 30 + (water_slope * 30)))
    
    # Calculate carbon footprint
    carbon_emissions = predicted_elec_monthly * 0.85 # 0.85 kg CO2 per kWh
    
    return {
        "building_name": building_name,
        "predicted_electricity_monthly_kwh": round(predicted_elec_monthly, 2),
        "predicted_water_monthly_liters": round(predicted_water_monthly, 2),
        "carbon_footprint_kg_co2": round(carbon_emissions, 2),
        "predicted_wastage_risk": "High" if elec_slope > 0 else "Low"
    }
