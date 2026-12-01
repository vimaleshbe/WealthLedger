from sqlmodel import Session

from app.core.asset_types import AssetType
from app.db import engine
from app.models import Asset, Owner
from app.services.owners import ensure_owner_seed
from tests.helpers import TEST_OWNERS

API = "/api/v1"


def _owners(response):
    return response.json()["owners"]


def _names(response) -> list[str]:
    return [owner["name"] for owner in _owners(response)]


def _owner_id(client, name: str) -> int:
    return next(
        owner["id"]
        for owner in _owners(client.get(f"{API}/owners"))
        if owner["name"] == name
    )


def test_owners_endpoint_returns_configured_people(clean_database):
    response = clean_database.get(f"{API}/owners")
    assert response.status_code == 200, response.text
    assert _names(response) == TEST_OWNERS
    assert _owners(response)[0]["is_default"] is True


def test_asset_owner_defaults_to_first_owner_and_can_change(clean_database):
    client = clean_database
    created = client.post(
        f"{API}/assets",
        json={"name": "Owner Test Stock", "asset_type": "stock"},
    )
    assert created.status_code == 201, created.text
    asset = created.json()
    assert asset["owner"] == TEST_OWNERS[0]

    updated = client.put(
        f"{API}/assets/{asset['id']}",
        json={
            "name": "Owner Test Stock",
            "asset_type": "stock",
            "owner": TEST_OWNERS[1],
        },
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["owner"] == TEST_OWNERS[1]

    filtered = client.get(f"{API}/assets?owner={TEST_OWNERS[1]}").json()
    assert [item["id"] for item in filtered] == [asset["id"]]


def test_asset_owner_must_be_configured(clean_database):
    response = clean_database.post(
        f"{API}/assets",
        json={
            "name": "Unknown Owner",
            "asset_type": "stock",
            "owner": "someone",
        },
    )
    assert response.status_code == 422


def test_owner_can_be_created_and_deleted(clean_database):
    client = clean_database
    created = client.post(f"{API}/owners", json={"name": "third"})
    assert created.status_code == 201, created.text
    owner_id = created.json()["id"]
    assert "third" in _names(client.get(f"{API}/owners"))

    deleted = client.delete(f"{API}/owners/{owner_id}")
    assert deleted.status_code == 204, deleted.text
    assert "third" not in _names(client.get(f"{API}/owners"))


def test_duplicate_owner_is_rejected(clean_database):
    response = clean_database.post(
        f"{API}/owners", json={"name": TEST_OWNERS[0].upper()}
    )
    assert response.status_code == 409


def test_rename_owner_updates_assets(clean_database):
    client = clean_database
    created = client.post(
        f"{API}/assets",
        json={"name": "Rename Test", "asset_type": "stock"},
    )
    asset = created.json()
    assert asset["owner"] == TEST_OWNERS[0]

    owner_id = _owner_id(client, TEST_OWNERS[0])
    renamed = client.put(f"{API}/owners/{owner_id}", json={"name": "renamed"})
    assert renamed.status_code == 200, renamed.text
    assert renamed.json()["name"] == "renamed"
    assert renamed.json()["is_default"] is True

    asset_after = client.get(f"{API}/assets/{asset['id']}").json()
    assert asset_after["owner"] == "renamed"
    assert _names(client.get(f"{API}/owners"))[0] == "renamed"

    duplicate = client.put(f"{API}/owners/{owner_id}", json={"name": TEST_OWNERS[1]})
    assert duplicate.status_code == 409


def test_delete_owner_in_use_is_blocked(clean_database):
    client = clean_database
    client.post(
        f"{API}/assets",
        json={"name": "In Use", "asset_type": "stock"},
    )
    owner_id = _owner_id(client, TEST_OWNERS[0])

    response = client.delete(f"{API}/owners/{owner_id}")
    assert response.status_code == 409
    assert TEST_OWNERS[0] in _names(client.get(f"{API}/owners"))


def test_owner_seed_from_existing_assets(clean_database):
    with Session(engine) as session:
        session.exec(Owner.__table__.delete())
        session.add(Asset(owner="legacy", name="Legacy", asset_type=AssetType.STOCK))
        session.commit()

    with Session(engine) as session:
        inserted = ensure_owner_seed(session)
        session.commit()

    assert inserted == 1
    assert _names(clean_database.get(f"{API}/owners")) == ["legacy"]
