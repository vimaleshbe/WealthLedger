from sqlmodel import Session, select

from app.db import engine
from app.models import User
from app.services.owners import create_owner

API = "/api/v1"


def _setup(
    client,
    username: str = "owner",
    password: str = "strong-password-123",
    owner_name: str | None = "Vimal",
):
    return client.post(
        f"{API}/auth/setup",
        json={
            "username": username,
            "password": password,
            "owner_name": owner_name,
        },
    )


def test_status_requires_setup_on_empty_database(empty_client):
    response = empty_client.get(f"{API}/auth/status")
    assert response.status_code == 200
    assert response.json() == {"setup_required": True, "needs_owner": True}


def test_setup_creates_account_owner_and_session(empty_client):
    response = _setup(empty_client, username="Owner")
    assert response.status_code == 201, response.text
    data = response.json()
    assert data["username"] == "Owner"
    assert data["csrf_token"]

    status = empty_client.get(f"{API}/auth/status").json()
    assert status == {"setup_required": False, "needs_owner": False}
    assert empty_client.get(f"{API}/auth/me").status_code == 200

    owners = empty_client.get(f"{API}/owners").json()["owners"]
    assert [owner["name"] for owner in owners] == ["Vimal"]
    assert owners[0]["is_default"] is True

    with Session(engine) as session:
        user = session.exec(select(User)).one()
        assert user.password_hash.startswith("scrypt$")
        assert user.password_hash != "strong-password-123"


def test_setup_cannot_run_twice(empty_client):
    assert _setup(empty_client).status_code == 201

    response = _setup(empty_client, username="someone-else")
    assert response.status_code == 409
    assert response.json()["detail"] == "Setup has already been completed."


def test_setup_rejects_weak_password(empty_client):
    response = _setup(empty_client, password="password123")
    assert response.status_code == 422

    status = empty_client.get(f"{API}/auth/status").json()
    assert status["setup_required"] is True
    assert status["needs_owner"] is True


def test_login_after_setup_is_case_insensitive(empty_client):
    assert _setup(empty_client, username="Owner").status_code == 201
    empty_client.cookies.clear()

    response = empty_client.post(
        f"{API}/auth/login",
        json={"username": "owner", "password": "strong-password-123"},
    )
    assert response.status_code == 200, response.text
    assert response.json()["username"] == "Owner"


def test_setup_keeps_existing_owners(empty_client):
    with Session(engine) as session:
        create_owner(session, "Existing")
        session.commit()

    status = empty_client.get(f"{API}/auth/status").json()
    assert status == {"setup_required": True, "needs_owner": False}

    assert _setup(empty_client, owner_name="New").status_code == 201
    owners = empty_client.get(f"{API}/owners").json()["owners"]
    assert [owner["name"] for owner in owners] == ["Existing"]
