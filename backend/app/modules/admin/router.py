"""Admin: lista de peças (todos os status), pendências de cadastro e relatórios de busca."""

from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Query
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import joinedload, selectinload

from app.core.deps import DB, AdminUser
from app.models import Category, Product, SearchLog
from app.modules.catalog.indexing import completeness
from app.modules.catalog.service import apply_text_search
from app.schemas.catalog import Page

router = APIRouter(prefix="/admin", tags=["Admin · Catálogo"])


class AdminProductRow(BaseModel):
    id: int
    sku: str
    name: str
    status: str
    department: str
    category: str
    completeness_score: int
    missing: list[str]


class TermCount(BaseModel):
    term: str
    count: int
    last_results: int | None = None


class SearchReport(BaseModel):
    days: int
    total_searches: int
    top_terms: list[TermCount]
    no_results: list[TermCount]


@router.get("/products", response_model=Page[AdminProductRow])
def admin_products(
    db: DB,
    _: AdminUser,
    q: str | None = None,
    status: str | None = None,
    only_pending: Annotated[bool, Query(description="Só cadastros incompletos (RF23)")] = False,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
):
    stmt = select(Product)
    if q:
        stmt = apply_text_search(stmt, q)
    if status:
        stmt = stmt.where(Product.status == status)
    if only_pending:
        stmt = stmt.where(Product.completeness_score < 100)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    products = (
        db.scalars(
            stmt.options(
                joinedload(Product.category).joinedload(Category.department),
                selectinload(Product.codes),
                selectinload(Product.prices),
                selectinload(Product.media),
            )
            .order_by(Product.completeness_score, Product.name)
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .unique()
        .all()
    )

    items = []
    for p in products:
        score, missing = completeness(db, p)
        items.append(
            AdminProductRow(
                id=p.id,
                sku=p.sku,
                name=p.name,
                status=p.status,
                department=p.category.department.name,
                category=p.category.name,
                completeness_score=score,
                missing=missing,
            )
        )
    return Page(items=items, total=total, page=page, page_size=page_size)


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
        top_terms=[TermCount(term=t, count=c) for t, c in top],
        no_results=[TermCount(term=t, count=c, last_results=0) for t, c in zero],
    )
