from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")

    jwt_secret: SecretStr = Field(min_length=32)
    cookie_secure: bool = False
    database_path: Path = Path("notes.db")
    ollama_enabled: bool = False
    advanced_features: bool = False
    ollama_model: str = "qwen2.5:7b"
    ollama_timeout_seconds: float = Field(default=90, gt=0, le=600)
    cpu_threads: int = Field(default=4, ge=1, le=32)
    model_budget_mb: int = Field(default=6144, ge=256, le=65536)
    low_performance: bool = False
    job_retention_hours: int = Field(default=24, ge=1, le=168)
    whisper_executable: Path | None = None
    whisper_model: Path | None = None
