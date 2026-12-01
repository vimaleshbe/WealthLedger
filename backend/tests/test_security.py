import pytest
from fastapi import Response

from app.core.config import settings
from app.core.passwords import (
    PasswordValidationError,
    hash_password,
    validate_password,
    verify_password,
)
from app.core.security import (
    SESSION_COOKIE_NAME,
    clear_session_cookie,
    set_session_cookie,
    validate_auth_settings,
    verify_csrf,
)
from app.services.auth import LoginRateLimiter, SessionData, SessionStore


@pytest.fixture()
def session_settings(monkeypatch):
    monkeypatch.setattr(settings, "auth_session_ttl_minutes", 60)
    monkeypatch.setattr(settings, "auth_session_idle_minutes", 30)
    monkeypatch.setattr(settings, "auth_max_login_attempts", 5)
    monkeypatch.setattr(settings, "auth_login_window_seconds", 300)


def test_validate_auth_settings_accepts_valid_values(session_settings):
    validate_auth_settings()


def test_validate_auth_settings_rejects_zero_session_ttl(monkeypatch, session_settings):
    monkeypatch.setattr(settings, "auth_session_ttl_minutes", 0)

    with pytest.raises(RuntimeError, match="AUTH_SESSION_TTL_MINUTES"):
        validate_auth_settings()


def test_validate_auth_settings_rejects_zero_login_attempts(
    monkeypatch, session_settings
):
    monkeypatch.setattr(settings, "auth_max_login_attempts", 0)

    with pytest.raises(RuntimeError, match="AUTH_MAX_LOGIN_ATTEMPTS"):
        validate_auth_settings()


def test_password_validation_rejects_short_password():
    with pytest.raises(PasswordValidationError, match="at least 8"):
        validate_password("short")


def test_password_validation_rejects_long_password():
    with pytest.raises(PasswordValidationError, match="at most 512"):
        validate_password("x" * 513)


def test_password_validation_rejects_weak_password():
    with pytest.raises(PasswordValidationError, match="too common"):
        validate_password("password123")


def test_password_hash_and_verify():
    stored = hash_password("test-password-123")

    assert stored.startswith("scrypt$")
    assert stored != "test-password-123"
    assert verify_password("test-password-123", stored)
    assert not verify_password("wrong-password", stored)


def test_verify_password_rejects_malformed_hash():
    assert not verify_password("test-password-123", "not-a-hash")


def test_verify_csrf():
    session = SessionData(
        session_id="session",
        username="admin",
        csrf_token="csrf-token",
        created_at=0.0,
        last_seen_at=0.0,
        expires_at=60.0,
    )

    assert verify_csrf(session, "csrf-token")
    assert not verify_csrf(session, "other-token")
    assert not verify_csrf(session, "")


def test_session_store_create_and_delete(session_settings):
    store = SessionStore()
    session_id, session = store.create("admin")

    assert store.get(session_id) is not None
    assert session.username == "admin"

    store.delete(session_id)
    assert store.get(session_id) is None


def test_session_store_expires_after_idle_timeout(monkeypatch, session_settings):
    monkeypatch.setattr(settings, "auth_session_idle_minutes", 0)
    store = SessionStore()
    session_id, _ = store.create("admin")

    assert store.get(session_id) is None


def test_session_store_expires_after_absolute_ttl(monkeypatch, session_settings):
    monkeypatch.setattr(settings, "auth_session_ttl_minutes", 0)
    store = SessionStore()
    session_id, _ = store.create("admin")

    assert store.get(session_id) is None


def test_session_store_caps_session_count(session_settings):
    store = SessionStore(max_sessions=2)
    first_id, _ = store.create("admin")
    second_id, _ = store.create("admin")
    third_id, _ = store.create("admin")

    assert store.get(first_id) is None
    assert store.get(second_id) is not None
    assert store.get(third_id) is not None


def test_rate_limiter_blocks_and_resets():
    limiter = LoginRateLimiter(max_attempts=2, window_seconds=60)

    assert limiter.retry_after("client") is None
    limiter.record_failure("client")
    limiter.record_failure("client")

    retry_after = limiter.retry_after("client")
    assert retry_after is not None
    assert retry_after >= 1

    limiter.reset("client")
    assert limiter.retry_after("client") is None


def test_rate_limiter_keys_are_independent():
    limiter = LoginRateLimiter(max_attempts=1, window_seconds=60)
    limiter.record_failure("first-client")

    assert limiter.retry_after("second-client") is None


def test_session_cookie_uses_safe_flags(monkeypatch, session_settings):
    monkeypatch.setattr(settings, "auth_cookie_secure", False)
    response = Response()

    set_session_cookie(response, "session-value")

    cookie = response.headers["set-cookie"]
    assert SESSION_COOKIE_NAME in cookie
    assert "HttpOnly" in cookie
    assert "SameSite=lax" in cookie
    assert "Path=/" in cookie
    assert "Max-Age=3600" in cookie
    assert "Secure" not in cookie


def test_session_cookie_is_secure_when_configured(monkeypatch, session_settings):
    monkeypatch.setattr(settings, "auth_cookie_secure", True)
    response = Response()

    set_session_cookie(response, "session-value")

    assert "Secure" in response.headers["set-cookie"]


def test_clear_session_cookie_expires_it(session_settings):
    response = Response()

    clear_session_cookie(response)

    cookie = response.headers["set-cookie"]
    assert "Max-Age=0" in cookie
    assert "HttpOnly" in cookie
