"""Asset valuation helpers shared by the API and dashboard."""

from sqlmodel import Session, select

from app.core.asset_types import AssetType, is_gold_asset_type
from app.core.gold import purity_from_asset
from app.models import Asset, MarketDataCache
from app.services.cash import get_asset_invested_value, get_asset_units
from app.services.fd import get_fd_balance, is_fd_asset
from app.services.gold import get_diamond_holdings
from app.services.gold_rates import get_cached_gold_rate
from app.services.retirement import (
    get_retirement_balance,
    is_retirement_asset,
)


def get_price_cache(session: Session, asset: Asset) -> MarketDataCache | None:
    """Return the cached price row used to value an asset."""
    if is_gold_asset_type(asset.asset_type):
        return get_cached_gold_rate(session, purity_from_asset(asset))
    if is_retirement_asset(asset) or is_fd_asset(asset) or not asset.symbol:
        return None
    return session.exec(
        select(MarketDataCache).where(
            MarketDataCache.asset_type == asset.asset_type,
            MarketDataCache.symbol == asset.symbol,
        )
    ).first()


def get_asset_current_value(session: Session, asset: Asset) -> float:
    """Return the market value from cached units, falling back to cost."""
    if is_retirement_asset(asset):
        return get_retirement_balance(session, asset.id)
    if is_fd_asset(asset):
        return get_fd_balance(session, asset.id)

    invested = get_asset_invested_value(session, asset.id)
    cache = get_price_cache(session, asset)
    if not cache:
        return invested
    units = get_asset_units(session, asset.id)
    value = units * cache.price
    if is_gold_asset_type(asset.asset_type):
        # Diamonds are held at invoice cost; there is no live diamond rate.
        value += get_diamond_holdings(session, asset.id).value
    return round(value, 2)


def get_asset_portfolio_value(session: Session, asset: Asset) -> float:
    """Value used in portfolio totals.

    Physical gold is marked to the latest 22K/24K rate per gram. Retirement
    accounts (PF, PPF, NPS) use their balance. Other assets keep the existing
    cost-basis behaviour.
    """
    if is_gold_asset_type(asset.asset_type):
        return get_asset_current_value(session, asset)
    if is_retirement_asset(asset):
        return get_retirement_balance(session, asset.id)
    if is_fd_asset(asset):
        return get_fd_balance(session, asset.id)
    return get_asset_invested_value(session, asset.id)


def get_price_unit(asset: Asset) -> str:
    if is_gold_asset_type(asset.asset_type):
        return "gram"
    if asset.asset_type == AssetType.NPS:
        return "unit"
    if is_retirement_asset(asset) or is_fd_asset(asset):
        return "balance"
    return "unit"
