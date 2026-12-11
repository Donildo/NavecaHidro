from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import RedirectResponse

from app.core.deps import DB, CurrentViewer
from app.core.text import normalize_search
from app.models import ProductStatus
from app.modules.catalog import service
from app.modules.search.service import log_search
from app.schemas.catalog import (
    DepartmentOut,
    FiltersOut,
    Page,
    ProductCard,
    ProductDetail,
    SuggestItem,
)

router = APIRouter(prefix="/catalog", tags=["Catálogo (loja)"])


def _parse_attrs(request: Request) -> dict[str, list[str]]:
    """Filtros técnicos: ?attr.tensao=220V&attr.diametro=1/2"&attr.diametro=3/4"

    Repetir a mesma chave soma valores (1/2" OU 3/4").
    """
    attrs: dict[str, list[str]] = {}
    for k, v in request.query_params.multi_items():
        if k.startswith("attr.") and v:
            attrs.setdefault(k.removeprefix("attr."), []).append(v)
    return attrs


@router.get("/departments")
def departments(db: DB) -> list[dict]:
    return [
        {
            **DepartmentOut.model_validate(d).model_dump(),
            "categories": [{"slug": c.slug, "name": c.name} for c in d.categories],
        }
        for d in service.list_departments(db)
    ]


@router.get("/products", response_model=Page[ProductCard])
def list_products(
    request: Request,
    db: DB,
    viewer: CurrentViewer,
    q: Annotated[str | None, Query(max_length=120, description="Nome, SKU, EAN, código")] = None,
    department: str | None = None,
    category: str | None = None,
    in_stock: bool = False,
    sort: Annotated[
        str, Query(pattern="^(relevancia|nome|menor_preco|maior_preco)$")
    ] = "relevancia",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 24,
):
    items, total = service.list_products(
        db,
        viewer,
        q=q,
        department=department,
        category=category,
        attrs=_parse_attrs(request),
        in_stock=in_stock,
        sort=sort,
        page=page,
        page_size=page_size,
    )
    if q and page == 1:
        log_search(db, q, total, viewer.tier)
    return Page(items=items, total=total, page=page, page_size=page_size)


@router.get("/filters", response_model=FiltersOut)
def filters(
    db: DB, q: str | None = None, department: str | None = None, category: str | None = None
):
    return service.filters(db, q=q, department=department, category=category)


@router.get("/suggest", response_model=list[SuggestItem])
def suggest(db: DB, q: Annotated[str, Query(min_length=2, max_length=120)]):
    nq = normalize_search(q)
    out = []
    for p in service.suggest(db, q):
        code = next((c.value for c in p.codes if nq in normalize_search(c.value)), None)
        out.append(SuggestItem(sku=p.sku, slug=p.slug, name=p.name, matched_code=code))
    return out


@router.get("/products/{slug}", response_model=ProductDetail)
def product_detail(slug: str, db: DB, viewer: CurrentViewer):
    product = service.get_by_slug(db, slug)
    if product is None:
        raise HTTPException(404, "Peça não encontrada")
    if product.status == ProductStatus.FORA_LINHA and product.substitute is not None:
        # Fora de linha: redireciona para o substituto
        return RedirectResponse(f"/catalog/products/{product.substitute.slug}", status_code=301)
    return service.to_detail(product, viewer)


@router.get("/compare", response_model=list[ProductDetail])
def compare(db: DB, viewer: CurrentViewer, ids: Annotated[str, Query(examples=["1,2,3"])]):
    """Comparador lado a lado (RF21). Máximo de 4 peças."""
    try:
        id_list = [int(x) for x in ids.split(",") if x.strip()][:4]
    except ValueError:
        raise HTTPException(
            422, "ids deve ser uma lista de números separados por vírgula"
        ) from None
    return [service.to_detail(p, viewer) for p in service.get_many(db, id_list)]
