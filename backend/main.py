from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.database import engine, Base
from backend.config import settings
from backend import models  # Registers SQLAlchemy models before create_all.

# Create database tables automatically
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.0.0",
    description="EcoWatch: AI-Powered Smart Waste Segregation & Environmental Sustainability Platform API"
)

# Set up CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify front-end domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Import and include routers (to be created next)
from backend.routers import auth, waste, violations, bins, building, rewards

app.include_router(auth.router, prefix="/api/v1/auth", tags=["Authentication"])
app.include_router(waste.router, prefix="/api/v1/waste", tags=["AI Waste Classification"])
app.include_router(violations.router, prefix="/api/v1/violations", tags=["Littering & Spitting Detection"])
app.include_router(bins.router, prefix="/api/v1/bins", tags=["IoT Smart Dustbin"])
app.include_router(building.router, prefix="/api/v1/building", tags=["Smart Building Monitoring"])
app.include_router(rewards.router, prefix="/api/v1/rewards", tags=["Gamified Reward System"])

@app.get("/")
def read_root():
    return {"message": "Welcome to EcoWatch API Portal. Access docs at /docs or /redoc"}
