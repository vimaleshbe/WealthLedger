"""Database-backed login accounts.

The portfolio has a single account. It is created from the first-run setup
screen and stored in SQLite; credentials never come from environment variables.
"""

from sqlalchemy import func
from sqlmodel import Session, select

from app.core.passwords import (
    PasswordValidationError,
    dummy_hash,
    hash_password,
    validate_password,
    verify_password,
)
from app.models import User, now_utc


class UserError(ValueError):
    pass


class UserAlreadyExistsError(UserError):
    pass


def validate_username(username: str) -> str:
    normalized = username.strip()
    if not normalized:
        raise UserError("Username is required.")
    if len(normalized) > 128:
        raise UserError("Username must be at most 128 characters long.")
    return normalized


def count_users(session: Session) -> int:
    return session.exec(select(func.count()).select_from(User)).one()


def get_user_by_username(session: Session, username: str) -> User | None:
    normalized = username.strip()
    if not normalized:
        return None
    return session.exec(
        select(User).where(func.lower(User.username) == normalized.lower())
    ).first()


def create_user(session: Session, username: str, password: str) -> User:
    normalized = validate_username(username)
    try:
        validate_password(password)
    except PasswordValidationError as exc:
        raise UserError(str(exc)) from exc
    if get_user_by_username(session, normalized) is not None:
        raise UserAlreadyExistsError("An account already exists.")
    if count_users(session) > 0:
        raise UserAlreadyExistsError("An account already exists.")

    user = User(username=normalized, password_hash=hash_password(password))
    session.add(user)
    session.flush()
    return user


def authenticate_user(session: Session, username: str, password: str) -> User | None:
    """Return the user when the password matches, otherwise None.

    A dummy verification runs for unknown usernames so the response time does
    not reveal whether an account exists.
    """
    user = get_user_by_username(session, username)
    if user is None:
        verify_password(password, dummy_hash())
        return None
    if not user.is_active:
        return None
    if not verify_password(password, user.password_hash):
        return None

    user.last_login_at = now_utc()
    user.updated_at = now_utc()
    return user
