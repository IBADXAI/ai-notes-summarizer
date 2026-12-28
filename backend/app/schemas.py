from datetime import UTC, datetime
from typing import Annotated, Literal, Self

from pydantic import (
    AliasChoices,
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    SecretStr,
    StringConstraints,
    field_serializer,
    field_validator,
    model_validator,
)


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Credentials(Input):
    email: EmailStr
    password: SecretStr = Field(min_length=1, max_length=72)

    @field_validator("email", mode="before")
    @classmethod
    def trim_email(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.lower()

    @field_validator("password")
    @classmethod
    def check_bcrypt_limit(cls, value: SecretStr) -> SecretStr:
        if len(value.get_secret_value().encode("utf-8")) > 72:
            raise ValueError("Password must be at most 72 UTF-8 bytes.")
        return value


class NewPassword(Credentials):
    @field_validator("password")
    @classmethod
    def check_length(cls, value: SecretStr) -> SecretStr:
        if len(value.get_secret_value()) < 8:
            raise ValueError("Use at least 8 characters for your password.")
        return value


class Register(NewPassword):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)] | None = None


class ResetPassword(NewPassword):
    code: SecretStr = Field(min_length=1, max_length=64)


class ConfirmPassword(Input):
    password: SecretStr = Field(min_length=1, max_length=72)

    @field_validator("password")
    @classmethod
    def check_length(cls, value: SecretStr) -> SecretStr:
        return Credentials.check_bcrypt_limit(value)


class Login(Credentials):
    remember_me: bool = False


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str | None
    email: str


class RegistrationOut(UserOut):
    recovery_code: str


Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Content = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100_000)]


class SummarizeRequest(Input):
    text: str = Field(min_length=1, max_length=10 * 1024 * 1024)
    title: str = Field(default="", max_length=200)
    length: Literal["short", "medium", "long"] = "medium"
    style: Literal["bullet_points", "structured_headings"] = "bullet_points"


class KeyTerm(Input):
    term: str = Field(min_length=1, max_length=200)
    definition: str = Field(min_length=1, max_length=1000)


class GeneratedSummary(BaseModel):
    summary: str
    key_terms: list[KeyTerm]
    key_takeaways: list[str]
    engine_used: Literal["extractive"]
    chunk_count: int
    compression_ratio: float


class SummaryCreate(Input):
    title: Title
    notebook_id: int | None = Field(default=None, ge=1)
    original_content: Content | None = None
    personal_notes: str = Field(default="", max_length=10000)
    duration_ms: int | None = Field(default=None, ge=0, le=2**31 - 1)
    content: Content = Field(validation_alias=AliasChoices("content", "summary"))
    source_type: Literal["file", "paste", "notebook", "unknown"] = "unknown"
    filename: str | None = Field(default=None, max_length=255)
    file_size: int | None = Field(default=None, ge=0, le=2**63 - 1)
    source_word_count: int | None = Field(default=None, ge=0, le=2**63 - 1)
    source_character_count: int | None = Field(default=None, ge=0, le=2**63 - 1)
    source_snippet: str = Field(default="", max_length=500)
    key_terms: list[KeyTerm] = Field(default_factory=list, max_length=10)
    key_takeaways: list[Annotated[str, Field(min_length=1, max_length=1000)]] = Field(
        default_factory=list, max_length=5
    )
    engine_used: Literal["ollama", "extractive"] | None = None
    chunk_count: int | None = Field(default=None, gt=0, le=2**63 - 1)
    compression_ratio: float | None = Field(default=None, ge=0, le=1)
    length: Literal["short", "medium", "long"] | None = None
    style: Literal["bullet_points", "structured_headings"] | None = None


class SummaryUpdate(Input):
    title: Title | None = None
    content: Content | None = None
    personal_notes: str | None = Field(default=None, max_length=10000)

    @model_validator(mode="after")
    def require_changes(self) -> Self:
        changes = self.model_dump(exclude_unset=True)
        if not changes or None in changes.values():
            raise ValueError("Supply a title or content. Values cannot be null.")
        return self


class SummaryOut(SummaryCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    created_at: datetime
    updated_at: datetime

    @field_serializer("created_at", "updated_at")
    def as_utc(self, value: datetime) -> datetime:
        # SQLite drops the timezone offset when reading a stored UTC timestamp.
        return value.replace(tzinfo=UTC)
