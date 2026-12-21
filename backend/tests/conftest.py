import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


@pytest.fixture
def client(tmp_path):
    settings = Settings(
        database_path=tmp_path / "test.db", jwt_secret="a" * 48, cookie_secure=False
    )
    with TestClient(create_app(settings)) as test_client:
        yield test_client
