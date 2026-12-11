"""Cotação do carrinho (RF17/RF18).

O navegador guarda só SKU e quantidade. Preço, estoque e situação são sempre
relidos aqui, pela mesma regra de preço por perfil da loja.
"""

from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models import Product, ProductStatus, StockStatus
from app.modules.catalog.service import load_options, to_card
from app.modules.pricing.service import Viewer
from app.schemas.cart import CartItemIn, CartLine, CartQuote
from app.schemas.catalog import ProductRef

CENT = Decimal("0.01")


def _money(v: Decimal) -> Decimal:
    return v.quantize(CENT, rounding=ROUND_HALF_UP)


def _warnings(product: Product, qty: Decimal, on_request: bool) -> list[str]:
    out: list[str] = []
    if on_request:
        out.append("sob_consulta")
    if not product.fractionable and qty != qty.to_integral_value():
        out.append("nao_fraciona")
    if product.fractionable and product.min_fraction and qty < product.min_fraction:
        out.append("abaixo_fracao_minima")
    stock = product.stock
    status = stock.status if stock else StockStatus.INDISPONIVEL
    if status == StockStatus.ENCOMENDA:
        out.append("encomenda")
    elif status == StockStatus.INDISPONIVEL:
        out.append("sem_estoque")
    elif stock and qty > stock.qty:
        out.append("estoque_insuficiente")
    return out


def quote(db: Session, items: list[CartItemIn], viewer: Viewer) -> CartQuote:
    # Mesma peça duas vezes (duas abas abertas, por exemplo): soma as quantidades.
    merged: dict[str, Decimal] = {}
    for it in items:
        sku = it.sku.strip()
        merged[sku] = merged.get(sku, Decimal(0)) + it.qty

    products = {
        p.sku: p
        for p in db.scalars(
            select(Product)
            .where(Product.sku.in_(merged), Product.status != ProductStatus.INATIVO)
            .options(*load_options(), joinedload(Product.substitute))
        ).unique()
    }

    lines: list[CartLine] = []
    total = Decimal(0)
    cnpj_total = Decimal(0)
    has_on_request = False

    for sku, qty in merged.items():
        product = products.get(sku)
        if product is None:
            lines.append(CartLine(sku=sku, qty=qty, status="nao_encontrado"))
            continue
        if product.status == ProductStatus.FORA_LINHA:
            sub = product.substitute
            lines.append(
                CartLine(
                    sku=sku,
                    qty=qty,
                    status="fora_linha",
                    product=to_card(product, viewer),
                    substitute=ProductRef.model_validate(sub) if sub else None,
                )
            )
            continue

        card = to_card(product, viewer)
        price = card.price
        on_request = price is not None and price.value is None
        line = CartLine(
            sku=sku,
            qty=qty,
            status="ok",
            product=card,
            fractionable=product.fractionable,
            min_fraction=product.min_fraction,
            warnings=_warnings(product, qty, on_request),
        )
        if price is not None and price.value is not None:
            line.subtotal = _money(price.value * qty)
            total += line.subtotal
            cnpj_unit = price.cnpj_value if price.cnpj_value is not None else price.value
            line.cnpj_subtotal = _money(cnpj_unit * qty)
            cnpj_total += line.cnpj_subtotal
        has_on_request = has_on_request or on_request
        lines.append(line)

    visible = viewer.tier is not None
    return CartQuote(
        lines=lines,
        total=_money(total) if visible else None,
        cnpj_total=_money(cnpj_total) if visible and viewer.sees_cnpj else None,
        has_on_request=has_on_request,
        prices_visible=visible,
    )
