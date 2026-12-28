import os
from hashlib import sha256
from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")

    jwt_secret: SecretStr = Field(min_length=32)
    cookie_secure: bool = False
    database_path: Path = Path("notes.db")

    @property
    def database_file(self) -> Path:
        return (ROOT / self.database_path).resolve()

    @property
    def workspace(self) -> str:
        # A display code, never an authentication secret. Cookies share a host across ports.
        return sha256(os.path.normcase(str(self.database_file)).encode()).hexdigest()[:12]

    @property
    def session_cookie(self) -> str:
        return "notes_session_" + self.workspace
