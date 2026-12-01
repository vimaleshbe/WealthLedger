"""Owner labels stored in SQLite.

Owners are display/grouping labels, not logins. The first owner is the default
for new assets. Existing asset rows are used to seed the table on upgrade so
no owner names are lost.
"""

from sqlalchemy import func
from sqlmodel import Session, select

from app.models import Asset, Owner, now_utc


class OwnerError(ValueError):
    pass


def validate_owner_name(name: str) -> str:
    normalized = name.strip()
    if not normalized:
        raise OwnerError("Owner name is required.")
    if len(normalized) > 64:
        raise OwnerError("Owner name must be at most 64 characters long.")
    return normalized


def count_owners(session: Session) -> int:
    return session.exec(select(func.count()).select_from(Owner)).one()


def list_owners(session: Session) -> list[Owner]:
    return list(session.exec(select(Owner).order_by(Owner.sort_order, Owner.id)).all())


def get_owner(session: Session, owner_id: int) -> Owner | None:
    return session.get(Owner, owner_id)


def get_owner_by_name(session: Session, name: str) -> Owner | None:
    normalized = name.strip()
    if not normalized:
        return None
    return session.exec(
        select(Owner).where(func.lower(Owner.name) == normalized.lower())
    ).first()


def get_default_owner(session: Session) -> str | None:
    owner = session.exec(select(Owner).order_by(Owner.sort_order, Owner.id)).first()
    return owner.name if owner else None


def ensure_owner_seed(session: Session) -> int:
    """Create owner rows from existing assets when the table is empty.

    Returns the number of owners inserted. The caller commits the session.
    """
    if count_owners(session) > 0:
        return 0

    rows = session.exec(
        select(Asset.owner, func.min(Asset.id))
        .where(Asset.owner != "")
        .group_by(Asset.owner)
        .order_by(func.min(Asset.id))
    ).all()
    for index, (name, _) in enumerate(rows):
        session.add(Owner(name=name, sort_order=index))
    session.flush()
    return len(rows)


def create_owner(session: Session, name: str) -> Owner:
    normalized = validate_owner_name(name)
    if get_owner_by_name(session, normalized) is not None:
        raise OwnerError("An owner with that name already exists.")

    highest = session.exec(select(func.max(Owner.sort_order))).one()
    sort_order = (highest if highest is not None else -1) + 1
    owner = Owner(name=normalized, sort_order=sort_order)
    session.add(owner)
    session.flush()
    return owner


def rename_owner(session: Session, owner: Owner, new_name: str) -> Owner:
    normalized = validate_owner_name(new_name)
    existing = get_owner_by_name(session, normalized)
    if existing is not None and existing.id != owner.id:
        raise OwnerError("An owner with that name already exists.")

    old_name = owner.name
    if old_name == normalized:
        return owner

    for asset in session.exec(select(Asset).where(Asset.owner == old_name)).all():
        asset.owner = normalized
    owner.name = normalized
    owner.updated_at = now_utc()
    session.flush()
    return owner


def delete_owner(session: Session, owner: Owner) -> None:
    used = session.exec(select(Asset.id).where(Asset.owner == owner.name)).first()
    if used is not None:
        raise OwnerError("Owner is used by existing assets and cannot be deleted.")
    session.delete(owner)
    session.flush()


def owner_asset_counts(session: Session) -> dict[str, int]:
    rows = session.exec(
        select(Asset.owner, func.count(Asset.id)).group_by(Asset.owner)
    ).all()
    return dict(rows)
