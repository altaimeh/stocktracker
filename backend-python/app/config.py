from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    database_url: str = "postgresql://stockuser:stockpass123@localhost:5432/stocktracker"
    redis_url: str = "redis://localhost:6379"
    secret_key: str = "super-secret-python-key-change-in-production"
    cache_ttl_seconds: int = 300  # 5 min cache for live prices
    history_cache_ttl: int = 3600  # 1 hour for historical
    
    class Config:
        env_file = ".env"


settings = Settings()
