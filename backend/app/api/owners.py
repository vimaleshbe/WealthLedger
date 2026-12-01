from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session

from app.db import get_session
from app.schemas import OwnerCreate, OwnerRead, OwnersResponse, OwnerUpdate
from app.services.owners import (
    OwnerError,
    create_owner,
    delete_owner,
    get_default_owner,
    get_owner,
    list_owners,
    owner_asset_counts,
    rename_owner,
)

router = APIRouter(prefix="/owners", tags=["owners"])


def _owner_read(
    owner_id: int,
    name: str,
    default_name: str | None,
    asset_count: int,
) -> OwnerRead:
    return OwnerRead(
        id=owner_id,
        name=name,
        is_default=name == default_name,
        asset_count=asset_count,
    )


def _owners_response(session: Session) -> OwnersResponse:
    counts = owner_asset_counts(session)
    default_name = get_default_owner(session)
    return OwnersResponse(
        owners=[
            _owner_read(owner.id, owner.name, default_name, counts.get(owner.name, 0))
            for owner in list_owners(session)
            if owner.id is not None
        ]
    )


@router.get("", response_model=OwnersResponse)
def get_owners(session: Session = Depends(get_session)) -> OwnersResponse:
    """Return the DB-backed owner labels and how many assets each holds."""
    return _owners_response(session)


@router.post("", response_model=OwnerRead, status_code=201)
def add_owner(data: OwnerCreate, session: Session = Depends(get_session)) -> OwnerRead:
    try:
        owner = create_owner(session, data.name)
    except OwnerError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=str(exc)
        ) from exc

    session.commit()
    session.refresh(owner)
    return _owner_read(owner.id, owner.name, get_default_owner(session), 0)


@router.put("/{owner_id}", response_model=OwnerRead)
def update_owner(
    owner_id: int,
    data: OwnerUpdate,
    session: Session = Depends(get_session),
) -> OwnerRead:
    owner = get_owner(session, owner_id)
    if owner is None:
        raise HTTPException(status_code=404, detail="Owner not found.")

    try:
        rename_owner(session, owner, data.name)
    except OwnerError as exc:
        session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=str(exc)
        ) from exc

    session.commit()
    session.refresh(owner)
    counts = owner_asset_counts(session)
    return _owner_read(
        owner.id, owner.name, get_default_owner(session), counts.get(owner.name, 0)
    )


@router.delete("/{owner_id}", status_code=204)
def remove_owner(owner_id: int, session: Session = Depends(get_session)) -> None:
    owner = get_owner(session, owner_id)
    if owner is None:
        raise HTTPException(status_code=404, detail="Owner not found.")

    try:
        delete_owner(session, owner)
    except OwnerError as exc:
        session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=str(exc)
        ) from exc

    session.commit()
