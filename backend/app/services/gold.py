"""Physical gold and jewellery purchase calculations.

Jewellers format invoices differently. Every monetary component is optional:
gold rate or direct gold value, wastage as a percentage/grams/amount, making
charge as a flat amount or per gram, diamond/stone lines by rate or value,
setting charge, discount, GST as a percentage or amount, and an optional
total-paid override.

The portfolio counts the gold value plus the net diamond/stone value. Wastage,
making/setting charges, GST and any excess discount are buying costs paid from
cash and are stored on the entry for transparency.
"""

from dataclasses import dataclass

from sqlmodel import Session, select

from app.core.entry_types import EntryType
from app.models import AssetEntry


class GoldDetailsError(ValueError):
    pass


@dataclass(frozen=True)
class GoldDiamondLine:
    """One diamond or stone line on a gold purchase."""

    carats: float
    rate_per_carat: float | None
    value: float

    def as_entry_detail(self) -> dict[str, float]:
        item: dict[str, float] = {
            "carats": round(self.carats, 4),
            "value": self.value,
        }
        if self.rate_per_carat is not None:
            item["rate_per_carat"] = round(self.rate_per_carat, 2)
        return item


@dataclass(frozen=True)
class GoldPurchaseBreakdown:
    grams: float
    price_per_gram: float | None
    gold_value: float
    wastage_mode: str | None
    wastage_percent: float | None
    wastage_grams: float | None
    wastage_amount: float
    making_charge_mode: str | None
    making_charge_rate: float | None
    making_charge: float
    setting_charge: float
    diamonds: tuple[GoldDiamondLine, ...]
    diamond_carats: float
    diamond_gross_value: float
    diamond_value: float
    discount: float
    gst_mode: str | None
    gst_percent: float | None
    gst_amount: float
    total_paid: float
    store_name: str | None = None
    total_paid_manual: bool = False

    @property
    def asset_value(self) -> float:
        """Cost basis after the invoice discount, before buying costs."""
        return round(
            max(self.gold_value + self.diamond_gross_value - self.discount, 0.0),
            2,
        )

    def as_entry_details(self) -> dict[str, object]:
        details: dict[str, object] = {
            "gold_value": self.gold_value,
            "wastage_amount": self.wastage_amount,
            "making_charge": self.making_charge,
            "setting_charge": self.setting_charge,
            "gst_mode": self.gst_mode,
            "gst_percent": self.gst_percent or 0.0,
            "gst_amount": self.gst_amount,
            "total_paid": self.total_paid,
            "discount": self.discount,
            "diamond_gross_value": self.diamond_gross_value,
            "diamond_value": self.diamond_value,
        }
        if self.store_name:
            details["store_name"] = self.store_name
        if self.total_paid_manual:
            details["total_paid_manual"] = True
        if self.price_per_gram is not None:
            details["gold_price_per_gram"] = round(self.price_per_gram, 2)
        if self.wastage_mode:
            details["wastage_mode"] = self.wastage_mode
        if self.wastage_percent is not None:
            details["wastage_percent"] = round(self.wastage_percent, 3)
        if self.wastage_grams is not None:
            details["wastage_grams"] = round(self.wastage_grams, 4)
        if self.making_charge_mode:
            details["making_charge_mode"] = self.making_charge_mode
        if self.making_charge_rate is not None:
            details["making_charge_rate"] = round(self.making_charge_rate, 2)
        if self.diamonds:
            details["diamonds"] = [
                diamond.as_entry_detail() for diamond in self.diamonds
            ]
        if self.diamond_carats > 0:
            details["diamond_carats"] = round(self.diamond_carats, 4)
        if len(self.diamonds) == 1 and self.diamonds[0].rate_per_carat is not None:
            details["diamond_rate_per_carat"] = round(
                self.diamonds[0].rate_per_carat, 2
            )
        return details


@dataclass(frozen=True)
class DiamondHoldings:
    """Diamond weight and value remaining after any units sold."""

    carats: float
    value: float


def _detail_number(details: dict | None, key: str) -> float:
    if not details:
        return 0.0
    try:
        return float(details.get(key) or 0)
    except (TypeError, ValueError):
        return 0.0


def get_diamond_holdings(session: Session, asset_id: int) -> DiamondHoldings:
    """Return the diamond carats and net cost still held in a gold asset.

    Diamonds are valued at invoice cost (there is no live diamond rate). When
    part of the gold is sold, the diamond component is reduced proportionally.
    """
    entries = session.exec(
        select(AssetEntry).where(AssetEntry.asset_id == asset_id)
    ).all()

    bought_units = 0.0
    sold_units = 0.0
    bought_carats = 0.0
    bought_value = 0.0
    for entry in entries:
        if entry.entry_type == EntryType.BUY:
            bought_units += entry.units
            bought_carats += _detail_number(entry.details, "diamond_carats")
            bought_value += _detail_number(entry.details, "diamond_value")
        elif entry.entry_type == EntryType.SELL:
            sold_units += entry.units

    if bought_units <= 0:
        return DiamondHoldings(carats=0.0, value=0.0)

    remaining_units = max(bought_units - sold_units, 0.0)
    ratio = min(remaining_units / bought_units, 1.0)
    return DiamondHoldings(
        carats=round(bought_carats * ratio, 4),
        value=round(bought_value * ratio, 2),
    )


def _number(value: object, label: str) -> float:
    try:
        number = float(value)
    except (TypeError, ValueError) as exc:
        raise GoldDetailsError(f"{label} must be a number.") from exc
    if number != number or number in (float("inf"), float("-inf")):
        raise GoldDetailsError(f"{label} must be a number.")
    return number


def _non_negative(value: object, label: str) -> float:
    number = _number(value, label)
    if number < 0:
        raise GoldDetailsError(f"{label} cannot be negative.")
    return number


def _optional_non_negative(value: object, label: str) -> float | None:
    if value in (None, ""):
        return None
    return _non_negative(value, label)


def _money(value: float) -> float:
    """Round paise the same way the UI and invoice do."""
    return round(value + 1e-9, 2)


def _parse_diamonds(details: dict) -> tuple[GoldDiamondLine, ...]:
    """Read diamond/stone lines, with legacy aggregate fields as fallback."""
    raw = details.get("diamonds")
    if isinstance(raw, list) and raw:
        diamonds: list[GoldDiamondLine] = []
        for index, item in enumerate(raw, start=1):
            if not isinstance(item, dict):
                raise GoldDetailsError(f"Diamond/stone {index} is invalid.")
            carats = _non_negative(
                item.get("carats", item.get("diamond_carats")),
                f"Diamond/stone {index} weight",
            )
            if carats <= 0:
                raise GoldDetailsError(
                    f"Diamond/stone {index} weight must be greater than zero."
                )

            rate_raw = item.get(
                "rate_per_carat",
                item.get("diamond_rate_per_carat"),
            )
            value_raw = item.get("value", item.get("diamond_value"))
            rate: float | None = None
            if rate_raw not in (None, ""):
                rate = _non_negative(rate_raw, f"Diamond/stone {index} rate")
                value = _money(carats * rate)
            elif value_raw not in (None, ""):
                value = _non_negative(value_raw, f"Diamond/stone {index} value")
            else:
                raise GoldDetailsError(
                    f"Enter the rate or value for diamond/stone {index}."
                )

            if value <= 0:
                raise GoldDetailsError(
                    f"Diamond/stone {index} value must be greater than zero."
                )
            diamonds.append(
                GoldDiamondLine(
                    carats=round(carats, 4),
                    rate_per_carat=rate,
                    value=value,
                )
            )
        return tuple(diamonds)

    carats = _non_negative(details.get("diamond_carats", 0), "Diamond weight")
    has_rate = details.get("diamond_rate_per_carat") not in (None, "")
    has_value = details.get("diamond_value") not in (None, "")
    rate = None
    if has_rate:
        rate = _non_negative(details.get("diamond_rate_per_carat"), "Diamond rate")
        value = _money(carats * rate)
    elif has_value:
        value = _non_negative(details.get("diamond_value"), "Diamond value")
    else:
        value = 0.0

    if carats > 0 and value <= 0:
        raise GoldDetailsError(
            "Enter the diamond value or rate per carat for the diamond weight."
        )
    if value > 0 and carats <= 0:
        raise GoldDetailsError(
            "Diamond weight must be greater than zero when a diamond value is entered."
        )
    if carats > 0:
        return (
            GoldDiamondLine(
                carats=round(carats, 4),
                rate_per_carat=rate,
                value=value,
            ),
        )
    return ()


def _wastage(
    details: dict, grams: float, gold_value: float, rate: float | None
) -> tuple[str | None, float | None, float | None, float]:
    direct_amount = _optional_non_negative(
        details.get("wastage_amount"), "Wastage amount"
    )
    grams_value = _optional_non_negative(details.get("wastage_grams"), "Wastage grams")
    percent_value = _optional_non_negative(
        details.get("wastage_percent"), "Wastage percent"
    )
    mode = details.get("wastage_mode")

    if direct_amount is not None:
        amount = direct_amount
        mode = mode or "amount"
    elif grams_value is not None:
        effective_rate = rate or (gold_value / grams if grams > 0 else None)
        if effective_rate is None:
            raise GoldDetailsError(
                "Enter the gold rate to calculate wastage from grams."
            )
        amount = _money(grams_value * effective_rate)
        mode = mode or "grams"
    elif percent_value is not None:
        amount = _money(gold_value * percent_value / 100)
        mode = mode or "percent"
    else:
        amount = 0.0
        mode = None

    effective_rate = rate or (gold_value / grams if grams > 0 else None)
    computed_grams = (
        round(amount / effective_rate, 4)
        if effective_rate and effective_rate > 0
        else None
    )
    computed_percent = round(amount / gold_value * 100, 3) if gold_value > 0 else None
    return (
        mode,
        percent_value or computed_percent,
        grams_value or computed_grams,
        amount,
    )


def _making_charge(
    details: dict, grams: float
) -> tuple[str | None, float | None, float]:
    amount = _optional_non_negative(details.get("making_charge"), "Making charge")
    rate = _optional_non_negative(
        details.get("making_charge_rate"), "Making charge rate"
    )
    mode = details.get("making_charge_mode")

    if mode == "per_gram" or (mode is None and rate is not None):
        if rate is None:
            raise GoldDetailsError("Enter the making charge per gram.")
        total = round(rate * grams, 2)
        return "per_gram", rate, total
    if amount is not None:
        return "flat", rate, amount
    if rate is not None:
        return "per_gram", rate, round(rate * grams, 2)
    return None, rate, 0.0


def calculate_gold_purchase(
    grams: float, details: dict | None
) -> GoldPurchaseBreakdown | None:
    """Calculate a gold purchase from invoice details.

    Returns ``None`` when the details contain neither a gold rate nor a direct
    gold value, keeping older entries that only stored a total value working.
    """
    if not details:
        return None

    rate = _optional_non_negative(details.get("gold_price_per_gram"), "Gold price")
    direct_gold_value = _optional_non_negative(details.get("gold_value"), "Gold value")
    if direct_gold_value is not None:
        gold_value = direct_gold_value
        if gold_value <= 0:
            raise GoldDetailsError("Gold value must be greater than zero.")
    elif rate is not None:
        if rate <= 0:
            raise GoldDetailsError("Gold price must be greater than zero.")
        gold_value = _money(grams * rate)
    else:
        return None

    wastage_mode, wastage_percent, wastage_grams, wastage_amount = _wastage(
        details, grams, gold_value, rate
    )
    making_mode, making_rate, making_charge = _making_charge(details, grams)
    setting_charge = (
        _optional_non_negative(details.get("setting_charge"), "Setting charge") or 0.0
    )
    diamonds = _parse_diamonds(details)
    diamond_carats = round(sum(diamond.carats for diamond in diamonds), 4)
    diamond_gross_value = round(sum(diamond.value for diamond in diamonds), 2)
    discount = _optional_non_negative(details.get("discount"), "Discount") or 0.0
    diamond_value = round(max(diamond_gross_value - discount, 0.0), 2)

    taxable = (
        gold_value
        + wastage_amount
        + making_charge
        + setting_charge
        + diamond_gross_value
        - discount
    )
    taxable = max(round(taxable, 2), 0.0)
    gst_percent = _optional_non_negative(details.get("gst_percent"), "GST percent")
    gst_override = _optional_non_negative(details.get("gst_amount"), "GST amount")
    gst_mode = (
        "amount"
        if gst_override is not None
        else ("percent" if gst_percent is not None else None)
    )
    gst_amount = (
        gst_override
        if gst_override is not None
        else round(taxable * (gst_percent or 0.0) / 100, 2)
    )
    total_override = _optional_non_negative(details.get("total_paid"), "Total paid")
    total_paid = (
        total_override if total_override is not None else round(taxable + gst_amount, 2)
    )

    store_name_raw = details.get("store_name")
    store_name = (
        str(store_name_raw).strip()[:120] if store_name_raw not in (None, "") else None
    )

    return GoldPurchaseBreakdown(
        grams=grams,
        price_per_gram=rate,
        gold_value=gold_value,
        wastage_mode=wastage_mode,
        wastage_percent=wastage_percent,
        wastage_grams=wastage_grams,
        wastage_amount=wastage_amount,
        making_charge_mode=making_mode,
        making_charge_rate=making_rate,
        making_charge=making_charge,
        setting_charge=setting_charge,
        diamonds=diamonds,
        diamond_carats=diamond_carats,
        diamond_gross_value=diamond_gross_value,
        diamond_value=diamond_value,
        discount=discount,
        gst_mode=gst_mode,
        gst_percent=gst_percent,
        gst_amount=gst_amount,
        total_paid=total_paid,
        store_name=store_name,
        total_paid_manual=total_override is not None,
    )
