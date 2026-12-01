import os
import shutil
import tempfile
from pathlib import Path

# Configure an isolated throwaway database before the app (and its settings)
# is imported by test modules. Credentials live in the DB now, so only session
# settings come from the environment.
_TEST_DIR = Path(tempfile.mkdtemp(prefix="portfolio-tests-"))
os.environ["DATABASE_URL"] = f"sqlite:///{(_TEST_DIR / 'test.db').as_posix()}"
os.environ["ENVIRONMENT"] = "test"
os.environ["AUTH_SESSION_TTL_MINUTES"] = "60"
os.environ["AUTH_SESSION_IDLE_MINUTES"] = "30"
os.environ["AUTH_COOKIE_SECURE"] = "false"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlmodel import Session, SQLModel  # noqa: E402

from app.db import engine  # noqa: E402
from app.main import app  # noqa: E402
from app.services.auth import login_rate_limiter, session_store  # noqa: E402
from tests.helpers import TEST_PASSWORD, TEST_USERNAME, seed_auth  # noqa: E402


@pytest.fixture(autouse=True)
def reset_auth_state():
    session_store.clear()
    login_rate_limiter.reset("testclient")
    yield
    session_store.clear()
    login_rate_limiter.reset("testclient")


def _clear_database() -> None:
    with Session(engine) as session:
        for table in reversed(SQLModel.metadata.sorted_tables):
            session.exec(table.delete())
        session.commit()


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        _clear_database()
        seed_auth()
        yield test_client


@pytest.fixture()
def empty_client():
    """A client whose database has no user or owners, for setup-flow tests."""
    with TestClient(app) as test_client:
        _clear_database()
        yield test_client


@pytest.fixture()
def auth_client(client):
    response = client.post(
        "/api/v1/auth/login",
        json={"username": TEST_USERNAME, "password": TEST_PASSWORD},
    )
    assert response.status_code == 200, response.text
    client.headers.update({"X-CSRF-Token": response.json()["csrf_token"]})
    return client


@pytest.fixture()
def clean_database(auth_client):
    """Empty every table in the isolated test database before a test."""
    url = str(engine.url)
    if "portfolio-tests-" not in url:
        raise RuntimeError(
            f"Refusing to clean a database outside the pytest temp directory: {url}"
        )

    _clear_database()
    seed_auth()
    return auth_client


def pytest_sessionfinish(session, exitstatus):
    engine.dispose()
    shutil.rmtree(_TEST_DIR, ignore_errors=True)
