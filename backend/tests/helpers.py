"""Shared test credentials and DB seeding."""

from sqlmodel import Session

from app.db import engine
from app.services.owners import count_owners, create_owner
from app.services.users import count_users, create_user

TEST_USERNAME = "testuser"
TEST_PASSWORD = "test-password-123"
TEST_OWNERS = ["vimalesh", "ambika"]


def seed_auth() -> None:
    """Create the test account and owners if the test database lacks them."""
    with Session(engine) as session:
        if count_users(session) == 0:
            create_user(session, TEST_USERNAME, TEST_PASSWORD)
        if count_owners(session) == 0:
            for name in TEST_OWNERS:
                create_owner(session, name)
        session.commit()
