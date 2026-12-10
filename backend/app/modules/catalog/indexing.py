"""Campos derivados de uma peça: texto de busca e completude do cadastro (RF23)."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.text import normalize_search
from app.models import AttributeDefinition, CodeType, PriceTier, Product


def build_search_text(product: Product) -> str:
    parts: list[str] = [product.name, product.sku, product.brand or ""]
    if product.category is not None:
        parts.append(product.category.name)
    parts += [c.value for c in product.codes]
    parts += [str(v) for v in (product.attributes or {}).values() if v not in (None, "")]
    return normalize_search(" ".join(parts))


def completeness(db: Session, product: Product) -> tuple[int, list[str]]:
    """Retorna (percentual 0–100, lista do que falta)."""
    missing: list[str] = []
    if not product.brand:
        missing.append("Marca / fabricante")
    if not any(c.type == CodeType.EAN for c in product.codes):
        missing.append("Código de barras (EAN)")
    if product.price_for(PriceTier.PUBLICO) is None:
        missing.append("Preço público")
    if not any(m.type == "foto" for m in product.media):
        missing.append("Foto principal")
    if not any(m.type == "datasheet" for m in product.media):
        missing.append("Ficha técnica em PDF")

    required = db.scalars(
        select(AttributeDefinition).where(
            AttributeDefinition.department_id == product.category.department_id,
            AttributeDefinition.required.is_(True),
        )
    ).all()
    attrs = product.attributes or {}
    for d in required:
        if not attrs.get(d.key):
            missing.append(f"Atributo: {d.label}")

    total_checks = 5 + len(required)
    score = round(100 * (total_checks - len(missing)) / total_checks)
    return score, missing


def refresh_derived(db: Session, product: Product) -> None:
    product.search_text = build_search_text(product)
    product.completeness_score, _ = completeness(db, product)
