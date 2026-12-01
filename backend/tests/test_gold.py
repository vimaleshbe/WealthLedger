from datetime import UTC, date, datetime

import pytest
from sqlmodel import Session

from app.core.asset_types import AssetType
from app.db import engine
from app.models import MarketDataCache
from app.services.gold_rates import fetch_joyalukkas_gold_rates

API = "/api/v1"


def _deposit(client, value: float = 200_000) -> None:
    response = client.post(
        f"{API}/cash/deposit",
        json={"date": "2026-01-01", "value": value},
    )
    assert response.status_code == 201, response.text


def _create_gold(client, purity: str = "22k", **extra) -> dict:
    payload = {
        "name": f"Gold {purity}",
        "asset_type": "physical_gold",
        "details": {"purity": purity},
        **extra,
    }
    response = client.post(f"{API}/assets", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def _add_gold_buy(
    client,
    asset_id: int,
    *,
    grams: float = 10,
    rate: float = 12_815,
    wastage: float = 8,
    gst: float = 3,
) -> dict:
    response = client.post(
        f"{API}/assets/{asset_id}/entries",
        json={
            "date": "2026-02-01",
            "value": 1,
            "units": grams,
            "entry_type": "buy",
            "affects_cash": True,
            "cash_value": 1,
            "details": {
                "gold_price_per_gram": rate,
                "wastage_percent": wastage,
                "gst_percent": gst,
            },
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_physical_gold_requires_supported_purity(clean_database):
    response = clean_database.post(
        f"{API}/assets",
        json={"name": "Unmarked gold", "asset_type": "physical_gold"},
    )
    assert response.status_code == 422

    for purity in ("14k", "18k", "22k", "24k"):
        gold = _create_gold(clean_database, purity)
        assert gold["gold_purity"] == purity
        assert gold["details"]["purity"] == purity


def test_gold_rates_endpoint_fetches_and_caches(clean_database, monkeypatch):
    calls: list[int] = []

    def fake_fetch():
        calls.append(1)
        return {
            "rates": {"22k": 12_815.0, "24k": 13_980.0},
            "rate_time": "2026-11-12 12:51:05",
            "branch": "ONLINE SHOP BANGALORE",
            "source": "Joyalukkas",
        }

    monkeypatch.setattr(
        "app.services.gold_rates.fetch_joyalukkas_gold_rates", fake_fetch
    )

    response = clean_database.get(f"{API}/gold/rates")
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["provider"] == "Joyalukkas"
    assert payload["region"] == "Tamil Nadu"
    assert payload["unit"] == "gram"
    assert payload["rates"]["22k"]["price_per_gram"] == 12_815.0
    assert payload["rates"]["24k"]["price_per_gram"] == 13_980.0
    assert payload["rates"]["22k"]["source"] == "Joyalukkas"
    # 14K and 18K are derived from the 24K board rate by karat ratio.
    assert payload["rates"]["18k"]["price_per_gram"] == 10_485.0
    assert payload["rates"]["14k"]["price_per_gram"] == 8_155.0
    assert payload["rates"]["18k"]["source"] == "Joyalukkas (derived)"
    assert len(calls) == 1

    # A normal view reuses the cached rates.
    response = clean_database.get(f"{API}/gold/rates")
    assert response.status_code == 200
    assert len(calls) == 1


def test_joyalukkas_parser_reads_both_purities(monkeypatch):
    class FakeResponse:
        status_code = 200

        def json(self):
            return {
                "data": {
                    "getgoldrates": {
                        "Status": 200,
                        "metal_rate_time": "2026-11-12 12:51:05",
                        "Data": [
                            {
                                "BRANCH_CODE": "ECM",
                                "BRANCH_NAME": "ONLINE SHOP BANGALORE",
                                "GOLD_22KT_RATE": "12815",
                                "GOLD_24KT_RATE": "13980",
                            }
                        ],
                    }
                }
            }

    def fake_get(url, **kwargs):
        assert url == "https://www.joyalukkas.in/graphql"
        assert kwargs["params"]["query"].lstrip().startswith("query getgoldrates")
        return FakeResponse()

    monkeypatch.setattr("app.services.gold_rates.httpx.get", fake_get)
    snapshot = fetch_joyalukkas_gold_rates()
    assert snapshot["rates"] == {"22k": 12_815.0, "24k": 13_980.0}
    assert snapshot["source"] == "Joyalukkas"


def test_gold_purchase_counts_only_metal_value(clean_database):
    client = clean_database
    _deposit(client, 200_000)
    gold = _create_gold(client, "22k")

    entry = _add_gold_buy(client, gold["id"])
    assert entry["value"] == 128_150.0
    assert entry["cash_value"] == 142_554.06
    assert entry["units"] == 10
    assert entry["details"]["gold_value"] == 128_150.0
    assert entry["details"]["wastage_amount"] == 10_252.0
    assert entry["details"]["gst_amount"] == 4_152.06
    assert entry["details"]["total_paid"] == 142_554.06

    cash = client.get(f"{API}/cash").json()
    assert cash["balance"] == 57_445.94
    assert cash["total_buys"] == 142_554.06

    valuation = client.get(f"{API}/assets/{gold['id']}/valuation").json()
    assert valuation["invested_value"] == 128_150.0
    assert valuation["current_value"] == 128_150.0
    assert valuation["total_units"] == 10
    assert valuation["price_unit"] == "gram"
    assert valuation["gold_purity"] == "22k"

    allocation = client.get(f"{API}/dashboard/allocation").json()
    by_category = {
        item["category"]: item["value"] for item in allocation["by_category"]
    }
    assert by_category["gold"] == 128_150.0


def test_gold_valuation_uses_purity_rate_times_grams(clean_database):
    client = clean_database
    _deposit(client, 200_000)
    gold = _create_gold(
        client,
        "24k",
        initial_date="2026-01-10",
        initial_value=130_000,
        initial_units=10,
        initial_cash_value=130_000,
        initial_entry_details={
            "gold_price_per_gram": 13_000,
            "wastage_percent": 0,
            "gst_percent": 0,
        },
    )

    with Session(engine) as session:
        session.add(
            MarketDataCache(
                asset_type=AssetType.PHYSICAL_GOLD,
                symbol="GOLD_24K",
                price=14_000,
                source="Joyalukkas",
                fetched_at=datetime.now(UTC),
            )
        )
        session.commit()

    valuation = client.get(f"{API}/assets/{gold['id']}/valuation").json()
    assert valuation["invested_value"] == 130_000.0
    assert valuation["current_value"] == 140_000.0
    assert valuation["latest_price"] == 14_000.0
    assert valuation["total_units"] == 10
    assert valuation["price_unit"] == "gram"
    assert valuation["gold_purity"] == "24k"

    allocation = client.get(f"{API}/dashboard/allocation").json()
    by_category = {
        item["category"]: item["value"] for item in allocation["by_category"]
    }
    assert by_category["gold"] == 140_000.0

    # XIRR includes physical gold, using the full invoice amount as the
    # outflow and the cached rate × grams as the current value.
    days = (date.today() - date(2026, 1, 10)).days
    expected_xirr = (140_000.0 / 130_000.0) ** (365.0 / days) - 1
    xirr = client.get(f"{API}/dashboard/xirr").json()
    assert xirr["xirr"] == pytest.approx(expected_xirr, abs=1e-6)
    assert xirr["xirr_percent"] == pytest.approx(
        round(expected_xirr * 100, 2), abs=0.01
    )


def test_lower_purity_valuation_is_derived_from_24k(clean_database):
    client = clean_database
    _deposit(client, 200_000)
    gold = _create_gold(
        client,
        "18k",
        initial_date="2026-01-10",
        initial_value=104_850,
        initial_units=10,
        initial_cash_value=104_850,
        initial_entry_details={
            "gold_price_per_gram": 10_485,
            "wastage_percent": 0,
            "gst_percent": 0,
        },
    )

    with Session(engine) as session:
        session.add(
            MarketDataCache(
                asset_type=AssetType.PHYSICAL_GOLD,
                symbol="GOLD_24K",
                price=14_000,
                source="Joyalukkas",
                fetched_at=datetime.now(UTC),
            )
        )
        session.commit()

    valuation = client.get(f"{API}/assets/{gold['id']}/valuation").json()
    assert valuation["gold_purity"] == "18k"
    assert valuation["latest_price"] == 10_500.0
    assert valuation["current_value"] == 105_000.0
    assert valuation["price_source"] == "Joyalukkas (derived)"


def test_gold_making_charge_is_a_cash_cost(clean_database):
    client = clean_database
    _deposit(client, 200_000)
    gold = _create_gold(client, "22k")

    response = client.post(
        f"{API}/assets/{gold['id']}/entries",
        json={
            "date": "2026-02-01",
            "value": 1,
            "units": 10,
            "entry_type": "buy",
            "affects_cash": True,
            "details": {
                "gold_price_per_gram": 12_815,
                "wastage_percent": 8,
                "gst_percent": 3,
                "making_charge": 3_000,
            },
        },
    )
    assert response.status_code == 201, response.text
    entry = response.json()
    assert entry["value"] == 128_150.0
    assert entry["details"]["making_charge"] == 3_000.0
    assert entry["cash_value"] == 145_644.06

    cash = client.get(f"{API}/cash").json()
    assert cash["balance"] == 54_355.94

    valuation = client.get(f"{API}/assets/{gold['id']}/valuation").json()
    assert valuation["invested_value"] == 128_150.0
    assert valuation["current_value"] == 128_150.0


def test_gold_with_diamond_counts_diamond_value(clean_database):
    client = clean_database
    _deposit(client, 300_000)
    gold = _create_gold(client, "22k")

    response = client.post(
        f"{API}/assets/{gold['id']}/entries",
        json={
            "date": "2026-02-01",
            "value": 1,
            "units": 10,
            "entry_type": "buy",
            "affects_cash": True,
            "details": {
                "gold_price_per_gram": 12_815,
                "wastage_percent": 8,
                "gst_percent": 3,
                "diamond_carats": 0.5,
                "diamond_value": 50_000,
                "setting_charge": 2_000,
                "making_charge": 3_000,
            },
        },
    )
    assert response.status_code == 201, response.text
    entry = response.json()
    assert entry["value"] == 178_150.0
    assert entry["cash_value"] == 199_204.06
    assert entry["details"]["diamond_carats"] == 0.5
    assert entry["details"]["diamond_value"] == 50_000.0
    assert entry["details"]["setting_charge"] == 2_000.0
    assert entry["details"]["making_charge"] == 3_000.0

    cash = client.get(f"{API}/cash").json()
    assert cash["balance"] == 100_795.94

    valuation = client.get(f"{API}/assets/{gold['id']}/valuation").json()
    assert valuation["invested_value"] == 178_150.0
    assert valuation["current_value"] == 178_150.0
    assert valuation["diamond_carats"] == 0.5
    assert valuation["diamond_value"] == 50_000.0

    with Session(engine) as session:
        session.add(
            MarketDataCache(
                asset_type=AssetType.PHYSICAL_GOLD,
                symbol="GOLD_22K",
                price=13_000,
                source="Joyalukkas",
                fetched_at=datetime.now(UTC),
            )
        )
        session.commit()

    valuation = client.get(f"{API}/assets/{gold['id']}/valuation").json()
    assert valuation["current_value"] == 180_000.0
    allocation = client.get(f"{API}/dashboard/allocation").json()
    by_category = {
        item["category"]: item["value"] for item in allocation["by_category"]
    }
    assert by_category["gold"] == 180_000.0


def test_gold_diamond_rate_per_carat_is_supported(clean_database):
    client = clean_database
    _deposit(client, 200_000)
    gold = _create_gold(client, "22k")

    response = client.post(
        f"{API}/assets/{gold['id']}/entries",
        json={
            "date": "2026-02-01",
            "value": 1,
            "units": 5,
            "entry_type": "buy",
            "affects_cash": True,
            "details": {
                "gold_price_per_gram": 12_815,
                "wastage_percent": 0,
                "gst_percent": 0,
                "diamond_carats": 0.4,
                "diamond_rate_per_carat": 100_000,
            },
        },
    )
    assert response.status_code == 201, response.text
    entry = response.json()
    assert entry["details"]["diamond_value"] == 40_000.0
    assert entry["value"] == 104_075.0


def test_gold_supports_multiple_diamonds(clean_database):
    client = clean_database
    gold = _create_gold(client, "22k")

    response = client.post(
        f"{API}/assets/{gold['id']}/entries",
        json={
            "date": "2026-02-01",
            "value": 1,
            "units": 10,
            "entry_type": "buy",
            "affects_cash": False,
            "details": {
                "gold_price_per_gram": 12_815,
                "wastage_percent": 0,
                "gst_percent": 3,
                "diamonds": [
                    {"carats": 0.2, "rate_per_carat": 100_000},
                    {"carats": 0.5, "rate_per_carat": 200_000},
                ],
            },
        },
    )
    assert response.status_code == 201, response.text
    entry = response.json()
    assert entry["value"] == 248_150.0
    assert entry["cash_value"] is None
    assert entry["details"]["diamond_carats"] == 0.7
    assert entry["details"]["diamond_value"] == 120_000.0
    assert len(entry["details"]["diamonds"]) == 2
    assert entry["details"]["diamonds"][0]["value"] == 20_000.0
    assert entry["details"]["diamonds"][1]["value"] == 100_000.0

    valuation = client.get(f"{API}/assets/{gold['id']}/valuation").json()
    assert valuation["invested_value"] == 248_150.0
    assert valuation["current_value"] == 248_150.0
    assert valuation["diamond_carats"] == 0.7
    assert valuation["diamond_value"] == 120_000.0


def test_gold_jewellery_asset_types_are_gold(clean_database):
    client = clean_database
    for purity, asset_type in (
        ("22k", "physical_gold"),
        ("22k", "gold_jewellery"),
        ("18k", "diamond_jewellery"),
    ):
        response = client.post(
            f"{API}/assets",
            json={
                "name": f"Gold {asset_type}",
                "asset_type": asset_type,
                "details": {"purity": purity},
            },
        )
        assert response.status_code == 201, response.text
        asset = response.json()
        assert asset["category"] == "gold"
        assert asset["gold_purity"] == purity


def test_diamond_jewellery_bill_supports_store_discount_and_per_gram_making(
    clean_database,
):
    client = clean_database
    created = client.post(
        f"{API}/assets",
        json={
            "name": "18K Diamond Drops",
            "asset_type": "diamond_jewellery",
            "details": {"purity": "18k"},
        },
    )
    assert created.status_code == 201, created.text
    asset_id = created.json()["id"]

    response = client.post(
        f"{API}/assets/{asset_id}/entries",
        json={
            "date": "2026-03-29",
            "value": 1,
            "units": 7.156,
            "entry_type": "buy",
            "affects_cash": False,
            "details": {
                "store_name": "Elite Jewellers",
                "gold_price_per_gram": 11_111,
                "wastage_mode": "grams",
                "wastage_grams": 1.145,
                "making_charge_mode": "per_gram",
                "making_charge_rate": 2_000,
                "diamonds": [
                    {"carats": 0.650, "rate_per_carat": 75_000},
                    {"carats": 0.330, "rate_per_carat": 375},
                    {"carats": 0.490, "rate_per_carat": 375},
                ],
                "discount": 3_250.01,
                "gst_mode": "percent",
                "gst_percent": 3,
                "total_paid": 156_922.01,
            },
        },
    )
    assert response.status_code == 201, response.text
    entry = response.json()
    assert entry["value"] == 125_317.81
    assert entry["cash_value"] is None
    details = entry["details"]
    assert details["store_name"] == "Elite Jewellers"
    assert details["wastage_amount"] == 12_722.10
    assert details["making_charge"] == 14_312.0
    assert details["making_charge_mode"] == "per_gram"
    assert details["making_charge_rate"] == 2_000.0
    assert details["diamond_carats"] == 1.47
    assert details["diamond_gross_value"] == 49_057.50
    assert details["diamond_value"] == 45_807.49
    assert details["discount"] == 3_250.01
    assert details["gst_mode"] == "percent"
    assert details["total_paid"] == 156_922.01
    assert details["total_paid_manual"] is True

    valuation = client.get(f"{API}/assets/{asset_id}/valuation").json()
    assert valuation["invested_value"] == 125_317.81
    assert valuation["current_value"] == 125_317.81
    assert valuation["diamond_carats"] == 1.47
    assert valuation["diamond_value"] == 45_807.49


def test_gold_invoice_can_use_direct_values_and_optional_charges(clean_database):
    client = clean_database
    asset = _create_gold(client, "22k", name="Direct Value Gold")
    asset_id = asset["id"]

    response = client.post(
        f"{API}/assets/{asset_id}/entries",
        json={
            "date": "2026-03-29",
            "value": 1,
            "units": 5,
            "entry_type": "buy",
            "affects_cash": False,
            "details": {
                "gold_value": 50_000,
                "making_charge_mode": "flat",
                "making_charge": 2_000,
                "gst_mode": "amount",
                "gst_amount": 1_000,
                "total_paid": 53_000,
            },
        },
    )
    assert response.status_code == 201, response.text
    entry = response.json()
    assert entry["value"] == 50_000.0
    assert entry["cash_value"] is None
    assert entry["details"].get("gold_price_per_gram") is None
    assert entry["details"]["wastage_amount"] == 0.0
    assert entry["details"]["gst_mode"] == "amount"
    assert entry["details"]["gst_amount"] == 1_000.0
    assert entry["details"]["total_paid"] == 53_000.0


def test_gold_diamond_requires_a_value(clean_database):
    client = clean_database
    _deposit(client, 200_000)
    gold = _create_gold(client, "22k")

    response = client.post(
        f"{API}/assets/{gold['id']}/entries",
        json={
            "date": "2026-02-01",
            "value": 1,
            "units": 5,
            "entry_type": "buy",
            "affects_cash": True,
            "details": {
                "gold_price_per_gram": 12_815,
                "wastage_percent": 0,
                "gst_percent": 0,
                "diamond_carats": 0.4,
            },
        },
    )
    assert response.status_code == 422
    assert "diamond value" in response.json()["detail"].lower()


def test_gold_initial_holding_uses_invoice_total_for_cash(clean_database):
    client = clean_database
    _deposit(client, 200_000)
    gold = _create_gold(
        client,
        "22k",
        initial_date=date.today().isoformat(),
        initial_value=128_150,
        initial_units=10,
        initial_cash_value=142_554.06,
        initial_entry_details={
            "gold_price_per_gram": 12_815,
            "wastage_percent": 8,
            "gst_percent": 3,
        },
    )

    cash = client.get(f"{API}/cash").json()
    assert cash["balance"] == 57_445.94

    valuation = client.get(f"{API}/assets/{gold['id']}/valuation").json()
    assert valuation["invested_value"] == 128_150.0
    assert valuation["current_value"] == 128_150.0


def test_backdated_gold_initial_holding_does_not_change_cash(clean_database):
    client = clean_database
    _deposit(client, 200_000)
    gold = _create_gold(
        client,
        "22k",
        initial_date="2026-01-10",
        initial_value=128_150,
        initial_units=10,
        initial_cash_value=142_554.06,
        initial_entry_details={
            "gold_price_per_gram": 12_815,
            "wastage_percent": 8,
            "gst_percent": 3,
        },
    )

    cash = client.get(f"{API}/cash").json()
    assert cash["balance"] == 200_000.0

    entries = client.get(f"{API}/assets/{gold['id']}/entries").json()
    assert entries[0]["affects_cash"] is False
    assert entries[0]["cash_value"] is None
    assert entries[0]["value"] == 128_150.0


def test_gold_sale_uses_sale_proceeds_for_cash(clean_database):
    client = clean_database
    _deposit(client, 200_000)
    gold = _create_gold(client, "22k")
    _add_gold_buy(client, gold["id"])

    response = client.post(
        f"{API}/assets/{gold['id']}/entries",
        json={
            "date": "2026-03-01",
            "value": 70_000,
            "units": 5,
            "entry_type": "sell",
            "affects_cash": True,
            "details": {"gold_price_per_gram": 14_000},
        },
    )
    assert response.status_code == 201, response.text
    sale = response.json()
    assert sale["value"] == 64_075.0
    assert sale["cash_value"] == 70_000.0
    assert sale["details"]["gold_price_per_gram"] == 14_000.0

    cash = client.get(f"{API}/cash").json()
    assert cash["balance"] == 127_445.94
