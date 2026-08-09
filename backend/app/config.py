import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    GROQ_API_KEY: str = ""
    RIME_API_KEY: str = ""
    QDRANT_URL: str = ""
    QDRANT_API_KEY: str = ""
    DATABASE_URL: str = "sqlite:///./lexiease.db"
    OPENAI_API_KEY: str = ""

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"

# Load settings
settings = Settings()

# Support fallback if settings are empty, we check os.environ too
if not settings.GROQ_API_KEY:
    settings.GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
if not settings.RIME_API_KEY:
    settings.RIME_API_KEY = os.getenv("RIME_API_KEY", "")
if not settings.QDRANT_URL:
    settings.QDRANT_URL = os.getenv("QDRANT_URL", "")
if not settings.QDRANT_API_KEY:
    settings.QDRANT_API_KEY = os.getenv("QDRANT_API_KEY", "")
if not settings.OPENAI_API_KEY:
    settings.OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
