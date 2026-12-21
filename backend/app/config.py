from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")

    jwt_secret: SecretStr = Field(min_length=32)
    cookie_secure: bool = False
    database_path: Path = Path("notes.db")
    ollama_enabled: bool = True
    ollama_model: str = "qwen2.5:7b"
    ollama_timeout_seconds: float = Field(default=90, gt=0, le=600)
