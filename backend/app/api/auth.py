import threading
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlmodel import Session

from app.api.deps import CurrentSession
from app.core.security import (
    clear_session_cookie,
    client_ip,
    set_session_cookie,
)
from app.db import get_session
from app.schemas import AuthStatus, LoginRequest, SessionRead, SetupRequest
from app.services.auth import SessionData, login_rate_limiter, session_store
from app.services.owners import OwnerError, count_owners, create_owner
from app.services.users import (
    UserError,
    authenticate_user,
    count_users,
    create_user,
)

router = APIRouter(prefix="/auth", tags=["auth"])

# The app is single-user and single-worker, but serialize setup anyway so two
# simultaneous first-run requests cannot both create an account.
_SETUP_LOCK = threading.Lock()


def _session_response(session: SessionData) -> SessionRead:
    return SessionRead(
        username=session.username,
        csrf_token=session.csrf_token,
        expires_at=datetime.fromtimestamp(session.expires_at, tz=UTC),
    )


def _retry_after_or_429(ip: str) -> None:
    retry_after = login_rate_limiter.retry_after(ip)
    if retry_after is not None:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many attempts. Try again later.",
            headers={"Retry-After": str(retry_after)},
        )


@router.get("/status", response_model=AuthStatus)
def auth_status(session: Session = Depends(get_session)) -> AuthStatus:
    """Public: tells the UI whether first-run setup is still available."""
    return AuthStatus(
        setup_required=count_users(session) == 0,
        needs_owner=count_owners(session) == 0,
    )


@router.post("/setup", response_model=SessionRead, status_code=201)
def setup(
    data: SetupRequest,
    request: Request,
    response: Response,
    session: Session = Depends(get_session),
) -> SessionRead:
    """Create the one account from the first-run screen and sign it in."""
    ip = client_ip(request)
    _retry_after_or_429(ip)

    with _SETUP_LOCK:
        try:
            if count_users(session) > 0:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Setup has already been completed.",
                )
            user = create_user(session, data.username, data.password)
            if count_owners(session) == 0:
                create_owner(session, data.owner_name or data.username)
            session.commit()
        except HTTPException:
            session.rollback()
            raise
        except (UserError, OwnerError) as exc:
            session.rollback()
            login_rate_limiter.record_failure(ip)
            raise HTTPException(
                status_code=422,
                detail=str(exc),
            ) from exc
        except Exception:
            session.rollback()
            raise

    session.refresh(user)
    session_id, session_data = session_store.create(user.username)
    set_session_cookie(response, session_id)
    return _session_response(session_data)


@router.post("/login", response_model=SessionRead)
def login(
    data: LoginRequest,
    request: Request,
    response: Response,
    session: Session = Depends(get_session),
) -> SessionRead:
    ip = client_ip(request)
    _retry_after_or_429(ip)

    user = authenticate_user(session, data.username, data.password)
    if user is None:
        session.rollback()
        login_rate_limiter.record_failure(ip)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
        )

    session.commit()
    login_rate_limiter.reset(ip)
    session_id, session_data = session_store.create(user.username)
    set_session_cookie(response, session_id)
    return _session_response(session_data)


@router.get("/me", response_model=SessionRead)
def me(session: CurrentSession) -> SessionRead:
    return _session_response(session)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(session: CurrentSession, response: Response) -> None:
    session_store.delete(session.session_id)
    clear_session_cookie(response)
