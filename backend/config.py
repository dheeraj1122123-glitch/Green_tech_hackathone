import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "EcoWatch Backend"
    ENV: str = os.getenv("ENV", "development")
    
    # Database Settings
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./ecowatch.db")
    
    # JWT Authentication Settings
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "ecowatch_super_secret_key_123456_change_me_in_prod")
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 1 day
    
    # External API Keys (Optional, fallback provided)
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    CLOUDINARY_URL: str = os.getenv("CLOUDINARY_URL", "")

    class Config:
        case_sensitive = True

settings = Settings()
