"""Admin: lista de peças (todos os status), pendências, indicadores, exportação e relatórios."""

import csv
import io
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import joinedload, selectinload

from app.core.deps import DB, AdminUser
from app.models import (
    AttributeDefinition,
    Category,
    CodeType,
    Department,
    ImportBatch,
    PriceTier,
    Product,
    ProductStatus,
    SearchLog,
)
from app.models.catalog import PUBLIC_STATUSES
from app.modules.catalog.indexing import completeness
from app.modules.catalog.service import apply_text_search
from app.schemas.catalog import Page, StockOut
from app.schemas.imports import BatchOut

router = APIRouter(prefix="/admin", tags=["Admin · Catálogo"])

STATUS_LABEL = {
    ProductStatus.ATIVO: "Ativo",
    ProductStatus.LANCAMENTO: "Lançamento",
    ProductStatus.INATIVO: "Inativo",
    ProductStatus.FORA_LINHA: "Fora de linha",
}


class AdminProductRow(BaseModel):
    id: int
    sku: str
    slug: str
    name: str
    brand: str | None
    status: str
    department: str
    department_slug: str
    category: str
    manufacturer_code: str | None
    ean: str | None
    equivalents: int
    attributes_summary: str
    sale_unit: str
    pack_qty: int | None
    fractionable: bool
    min_fraction: Decimal | None
    stock: StockOut | None
    price_publico: Decimal | None
    price_cnpj: Decimal | None
    substitute_sku: str | None
    has_photo: bool
    completeness_score: int
    missing: list[str]


class DepartmentCount(BaseModel):
    slug: str
    name: str
    count: int


class AdminSummary(BaseModel):
    total: int
    active: int
    active_by_department: list[DepartmentCount]
    pending: int
    discontinued: int
    discontinued_with_substitute: int
    no_result_searches: int  # buscas sem resultado nos últimos 30 dias
    top_no_result_term: str | None
    last_batch: BatchOut | None


class TermCount(BaseModel):
    term: str
    count: int
    last_results: int | None = None


class SearchReport(BaseModel):
    days: int
    total_searches: int
    no_results_total: int
    top_terms: list[TermCount]
    no_results: list[TermCount]


def _filtered(q: str | None, status: str | None, department: str | None, only_pending: bool):
    stmt = select(Product)
    if q:
        stmt = apply_text_search(stmt, q)
    if status:
        stmt = stmt.where(Product.status == status)
    if department:
        stmt = (
            stmt.join(Category, Product.category_id == Category.id)
            .join(Department, Category.department_id == Department.id)
            .where(Department.slug == department)
        )
    if only_pending:
        stmt = stmt.where(Product.completeness_score < 100)
    return stmt


def _row(db, p: Product) -> AdminProductRow:
    score, missing = completeness(db, p)
    values = [str(v) for v in (p.attributes or {}).values() if v not in (None, "")]
    return AdminProductRow(
        id=p.id,
        sku=p.sku,
        slug=p.slug,
        name=p.name,
        brand=p.brand,
        status=p.status,
        department=p.category.department.name,
        department_slug=p.category.department.slug,
        category=p.category.name,
        manufacturer_code=p.manufacturer_code,
        ean=next((c.value for c in p.codes if c.type == CodeType.EAN), None),
        equivalents=sum(1 for c in p.codes if c.type == CodeType.EQUIVALENTE),
        attributes_summary=" · ".join(values[:4]),
        sale_unit=p.sale_unit,
        pack_qty=p.pack_qty,
        fractionable=p.fractionable,
        min_fraction=p.min_fraction,
        stock=StockOut.model_validate(p.stock) if p.stock else None,
        price_publico=p.price_for(PriceTier.PUBLICO),
        price_cnpj=p.price_for(PriceTier.CNPJ),
        substitute_sku=p.substitute.sku if p.substitute else None,
        has_photo=any(m.type == "foto" for m in p.media),
        completeness_score=score,
        missing=missing,
    )


def _load_all():
    return (
        joinedload(Product.category).joinedload(Category.department),
        selectinload(Product.codes),
        selectinload(Product.prices),
        selectinload(Product.media),
        joinedload(Product.stock),
        joinedload(Product.substitute),
    )


@router.get("/products", response_model=Page[AdminProductRow])
def admin_products(
    db: DB,
    _: AdminUser,
    q: str | None = None,
    status: str | None = None,
    department: str | None = None,
    only_pending: Annotated[bool, Query(description="Só cadastros incompletos (RF23)")] = False,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
):
    """Todas as peças (inclusive inativas e fora de linha), pendências primeiro."""
    stmt = _filtered(q, status, department, only_pending)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    products = (
        db.scalars(
            stmt.options(*_load_all())
            .order_by(Product.completeness_score, Product.name)
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .unique()
        .all()
    )
    items = [_row(db, p) for p in products]
    return Page(items=items, total=total, page=page, page_size=page_size)


@router.get("/summary", response_model=AdminSummary)
def summary(db: DB, _: AdminUser):
    """Indicadores do topo do painel."""
    total = db.scalar(select(func.count(Product.id))) or 0
    by_dept = db.execute(
        select(Department.slug, Department.name, func.count(Product.id))
        .join(Category, Category.department_id == Department.id)
        .join(Product, Product.category_id == Category.id)
        .where(Product.status.in_(PUBLIC_STATUSES))
        .group_by(Department.slug, Department.name)
        .order_by(Department.name)
    ).all()
    discontinued = select(Product).where(Product.status == ProductStatus.FORA_LINHA).subquery()
    since = datetime.now(UTC) - timedelta(days=30)
    no_result = (
        select(SearchLog).where(SearchLog.created_at >= since, SearchLog.results == 0).subquery()
    )
    top_term = db.execute(
        select(no_result.c.normalized_term, func.count())
        .group_by(no_result.c.normalized_term)
        .order_by(func.count().desc())
        .limit(1)
    ).first()
    last = db.scalar(select(ImportBatch).order_by(ImportBatch.id.desc()).limit(1))
    return AdminSummary(
        total=total,
        active=sum(c for _, _, c in by_dept),
        active_by_department=[DepartmentCount(slug=s, name=n, count=c) for s, n, c in by_dept],
        pending=db.scalar(select(func.count(Product.id)).where(Product.completeness_score < 100))
        or 0,
        discontinued=db.scalar(select(func.count()).select_from(discontinued)) or 0,
        discontinued_with_substitute=db.scalar(
            select(func.count())
            .select_from(discontinued)
            .where(discontinued.c.substitute_id.is_not(None))
        )
        or 0,
        no_result_searches=db.scalar(select(func.count()).select_from(no_result)) or 0,
        top_no_result_term=top_term[0] if top_term else None,
        last_batch=BatchOut.model_validate(last) if last else None,
    )


def _num(v: Decimal | int | None) -> str:
    """Número no formato da planilha brasileira: 48,90 · 142 · 2,5."""
    if v is None:
        return ""
    if isinstance(v, int):
        return str(v)
    if v == v.to_integral_value():
        return str(v.quantize(Decimal(1)))
    return f"{v:.2f}".replace(".", ",")


EXPORT_COLUMNS = [
    "SKU",
    "Nome",
    "Marca",
    "Departamento",
    "Categoria",
    "EAN",
    "Código fabricante",
    "Equivalentes",
    "Preço público",
    "Preço CNPJ",
    "Estoque",
    "Prazo de entrega",
    "Unidade",
    "Embalagem",
    "Vende fracionado",
    "Fração mínima",
    "Situação",
    "Observação técnica",
]


@router.get("/products/export.csv")
def export_products(
    db: DB,
    _: AdminUser,
    q: str | None = None,
    status: str | None = None,
    department: str | None = None,
    only_pending: bool = False,
):
    """Catálogo em planilha, no mesmo formato da importação.

    Dá para abrir no Excel, corrigir preço ou estoque e importar de volta.
    """
    defs = db.scalars(
        select(AttributeDefinition).order_by(
            AttributeDefinition.department_id, AttributeDefinition.position
        )
    ).all()
    attr_cols: dict[str, str] = {}
    for d in defs:
        attr_cols.setdefault(d.key, d.label)

    products = (
        db.scalars(
            _filtered(q, status, department, only_pending)
            .options(*_load_all())
            .order_by(Product.sku)
        )
        .unique()
        .all()
    )

    buf = io.StringIO()
    buf.write("﻿")  # BOM: o Excel abre os acentos certo
    w = csv.writer(buf, delimiter=";", lineterminator="\r\n")
    w.writerow(EXPORT_COLUMNS + list(attr_cols.values()))
    for p in products:
        codes = p.codes
        stock = p.stock
        attrs = p.attributes or {}
        w.writerow(
            [
                p.sku,
                p.name,
                p.brand or "",
                p.category.department.name,
                p.category.name,
                next((c.value for c in codes if c.type == CodeType.EAN), ""),
                p.manufacturer_code or "",
                ";".join(c.value for c in codes if c.type == CodeType.EQUIVALENTE),
                _num(p.price_for(PriceTier.PUBLICO)),
                _num(p.price_for(PriceTier.CNPJ)),
                _num(stock.qty) if stock else "",
                stock.lead_days if stock and stock.lead_days is not None else "",
                p.sale_unit,
                p.pack_qty or "",
                "Sim" if p.fractionable else "Não",
                _num(p.min_fraction),
                STATUS_LABEL.get(p.status, p.status),
                p.technical_note or "",
                *[attrs.get(k, "") or "" for k in attr_cols],
            ]
        )
    stamp = datetime.now(UTC).strftime("%Y%m%d")
    return StreamingResponse(
        iter([buf.getvalue().encode("utf-8")]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="catalogo_naveca_{stamp}.csv"'},
    )


@router.get("/reports/searches", response_model=SearchReport)
def search_report(
    db: DB,
    _: AdminUser,
    days: Annotated[int, Query(ge=1, le=365)] = 30,
    limit: Annotated[int, Query(ge=1, le=100)] = 10,
):
    """Termos mais buscados e buscas sem resultado (RF24)."""
    since = datetime.now(UTC) - timedelta(days=days)
    base = select(SearchLog).where(SearchLog.created_at >= since).subquery()
    total = db.scalar(select(func.count()).select_from(base)) or 0
    zero_total = db.scalar(select(func.count()).select_from(base).where(base.c.results == 0)) or 0

    top = db.execute(
        select(base.c.normalized_term, func.count())
        .group_by(base.c.normalized_term)
        .order_by(func.count().desc())
        .limit(limit)
    ).all()
    zero = db.execute(
        select(base.c.normalized_term, func.count())
        .where(base.c.results == 0)
        .group_by(base.c.normalized_term)
        .order_by(func.count().desc())
        .limit(limit)
    ).all()
    return SearchReport(
        days=days,
        total_searches=total,
        no_results_total=zero_total,
        top_terms=[TermCount(term=t, count=c) for t, c in top],
        no_results=[TermCount(term=t, count=c, last_results=0) for t, c in zero],
    )
