"""Regra única de preço por perfil (RF09).

Todo produto que sai da API passa por aqui. Assim o preço de revenda CNPJ
nunca chega ao navegador de quem não tem direito a ele.
"""

from dataclasses import dataclass

from app.core.config import get_settings
from app.models import PriceTier, Product, Role, User
from app.schemas.catalog import PriceOut


@dataclass(frozen=True)
class Viewer:
    user: User | None
    # None = preço oculto (visitante quando PUBLIC_PRICES_VISIBLE=false)
    tier: str | None

    @property
    def sees_cnpj(self) -> bool:
        return self.tier == PriceTier.CNPJ


def viewer_for(user: User | None) -> Viewer:
    if user is None:
        tier = PriceTier.PUBLICO if get_settings().public_prices_visible else None
        return Viewer(user=None, tier=tier)
    if user.role in (Role.ADMIN, Role.SELLER):
        return Viewer(user=user, tier=PriceTier.CNPJ)
    return Viewer(user=user, tier=user.price_tier)


def price_for(product: Product, viewer: Viewer) -> PriceOut | None:
    if viewer.tier is None:
        return None
    public = product.price_for(PriceTier.PUBLICO)
    cnpj = product.price_for(PriceTier.CNPJ) if viewer.sees_cnpj else None
    return PriceOut(
        value=public,
        cnpj_value=cnpj,
        unit=product.sale_unit,
        on_request=public is None,
    )
