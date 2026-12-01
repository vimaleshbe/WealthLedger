"""Credential, session-cookie, and CSRF helpers."""

import hashlib
import hmac

from fastapi import Request, Response

from app.core.config import settings
from app.services.auth import SessionData

CSRF_HEADER_NAME = "X-CSRF-Token"

# The __Host- prefix binds the cookie to this exact host and path and requires
# Secure, which prevents subdomain cookie injection. It is only valid on HTTPS.
SESSION_COOKIE_NAME = (
    "__Host-portfolio_session" if settings.cookie_secure else "portfolio_session"
)


def validate_auth_settings() -> None:
    """Fail closed when session settings are obviously unsafe.

    Credentials no longer come from the environment: the first user is created
    from the UI and stored in SQLite.
    """
    if settings.auth_session_ttl_minutes <= 0:
        raise RuntimeError("AUTH_SESSION_TTL_MINUTES must be greater than 0.")
    if settings.auth_session_idle_minutes <= 0:
        raise RuntimeError("AUTH_SESSION_IDLE_MINUTES must be greater than 0.")
    if settings.auth_max_login_attempts <= 0:
        raise RuntimeError("AUTH_MAX_LOGIN_ATTEMPTS must be greater than 0.")
    if settings.auth_login_window_seconds <= 0:
        raise RuntimeError("AUTH_LOGIN_WINDOW_SECONDS must be greater than 0.")


def _constant_time_equal(left: str, right: str) -> bool:
    """Hash before comparing so differing lengths do not leak timing."""
    return hmac.compare_digest(
        hashlib.sha256(left.encode("utf-8")).digest(),
        hashlib.sha256(right.encode("utf-8")).digest(),
    )


def verify_csrf(session: SessionData, token: str) -> bool:
    return bool(token) and _constant_time_equal(token, session.csrf_token)


def client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def set_session_cookie(response: Response, session_id: str) -> None:
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=session_id,
        max_age=settings.auth_session_ttl_minutes * 60,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        path="/",
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )
