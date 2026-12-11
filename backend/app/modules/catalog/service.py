from sqlalchemy import Select, case, exists, func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.text import normalize_search
from app.models import (
    AttributeDefinition,
    Category,
    CodeType,
    Department,
    PriceTier,
    Product,
    ProductCode,
    ProductPrice,
    ProductStatus,
    Stock,
    StockStatus,
)
from app.models.catalog import PUBLIC_STATUSES
from app.modules.pricing.service import Viewer, price_for
from app.schemas.catalog import (
    DepartmentCount,
    FilterGroup,
    FiltersOut,
    FilterValue,
    ProductCard,
    ProductDetail,
    SpecOut,
)

SORTS = {"relevancia", "nome", "menor_preco", "maior_preco"}


def _load_options():
    return (
        joinedload(Product.category).joinedload(Category.department),
        selectinload(Product.prices),
        selectinload(Product.codes),
        joinedload(Product.stock),
    )


def _escape_like(token: str) -> str:
    return token.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def exact_code_rank(q: str):
    """0 = SKU ou código próprio igual ao termo; 1 = código equivalente igual; 2 = resto."""
    term = q.strip()
    own_code = exists().where(
        ProductCode.product_id == Product.id,
        func.lower(ProductCode.value) == term.lower(),
        ProductCode.type != CodeType.EQUIVALENTE,
    )
    equiv_code = exists().where(
        ProductCode.product_id == Product.id,
        func.lower(ProductCode.value) == term.lower(),
    )
    return case(
        (func.lower(Product.sku) == term.lower(), 0),
        (own_code, 0),
        (equiv_code, 1),
        else_=2,
    )


def name_prefix_rank(q: str):
    """0 = o nome começa com o termo ("disj" -> "Disjuntor ..."); 1 = o resto."""
    nq = normalize_search(q)
    return case((Product.search_text.like(f"{_escape_like(nq)}%", escape="\\"), 0), else_=1)


def apply_text_search(stmt: Select, q: str) -> Select:
    """Cada palavra digitada precisa aparecer no texto de busca (nome, códigos, atributos)."""
    for token in normalize_search(q).split():
        stmt = stmt.where(Product.search_text.ilike(f"%{_escape_like(token)}%", escape="\\"))
    return stmt


def _base_filters(
    stmt: Select,
    *,
    q: str | None,
    department: str | None,
    category: str | None,
    attrs: dict[str, list[str]],
    in_stock: bool,
) -> Select:
    stmt = stmt.join(Product.category).join(Category.department)
    stmt = stmt.where(Product.status.in_(PUBLIC_STATUSES))
    if department:
        stmt = stmt.where(Department.slug == department)
    if category:
        stmt = stmt.where(Category.slug == category)
    # Valores do mesmo atributo somam (OU); atributos diferentes restringem (E).
    for key, values in attrs.items():
        if values:
            stmt = stmt.where(Product.attributes[key].astext.in_(values))
    if in_stock:
        stmt = stmt.join(Product.stock).where(
            Stock.status.in_([StockStatus.DISPONIVEL, StockStatus.BAIXO])
        )
    if q:
        stmt = apply_text_search(stmt, q)
    return stmt


def to_card(product: Product, viewer: Viewer) -> ProductCard:
    card = ProductCard.model_validate(product)
    card.price = price_for(product, viewer)
    return card


def build_specs(defs: list[AttributeDefinition], attributes: dict) -> list[SpecOut]:
    """Atributos da peça com rótulo e unidade. Chaves sem cadastro vão no fim, com o nome cru."""
    attributes = attributes or {}
    known = {d.key for d in defs}
    specs = [
        SpecOut(key=d.key, label=d.label, unit=d.unit, value=str(attributes[d.key]))
        for d in defs
        if attributes.get(d.key) not in (None, "")
    ]
    specs += [
        SpecOut(key=k, label=k.replace("_", " ").capitalize(), value=str(v))
        for k, v in attributes.items()
        if k not in known and v not in (None, "")
    ]
    return specs


def attribute_defs_by_department(db: Session, department_ids: set[int]) -> dict[int, list]:
    defs = db.scalars(
        select(AttributeDefinition)
        .where(AttributeDefinition.department_id.in_(department_ids))
        .order_by(AttributeDefinition.position)
    ).all()
    out: dict[int, list] = {i: [] for i in department_ids}
    for d in defs:
        out[d.department_id].append(d)
    return out


def to_detail(
    db: Session, product: Product, viewer: Viewer, defs: list | None = None
) -> ProductDetail:
    detail = ProductDetail.model_validate(product)
    detail.price = price_for(product, viewer)
    if defs is None:
        dept_id = product.category.department_id
        defs = attribute_defs_by_department(db, {dept_id})[dept_id]
    detail.specs = build_specs(defs, product.attributes)
    return detail


def to_details(db: Session, products: list[Product], viewer: Viewer) -> list[ProductDetail]:
    """Vários produtos (comparador) com uma única consulta de atributos."""
    defs = attribute_defs_by_department(db, {p.category.department_id for p in products})
    return [to_detail(db, p, viewer, defs[p.category.department_id]) for p in products]


def list_products(
    db: Session,
    viewer: Viewer,
    *,
    q: str | None = None,
    department: str | None = None,
    category: str | None = None,
    attrs: dict[str, list[str]] | None = None,
    in_stock: bool = False,
    sort: str = "relevancia",
    page: int = 1,
    page_size: int = 24,
) -> tuple[list[ProductCard], int]:
    filters = dict(
        q=q, department=department, category=category, attrs=attrs or {}, in_stock=in_stock
    )
    count_stmt = _base_filters(select(func.count(Product.id)), **filters)
    total = db.scalar(count_stmt) or 0

    stmt = _base_filters(select(Product), **filters).options(*_load_options())
    if sort in ("menor_preco", "maior_preco"):
        price_sq = (
            select(ProductPrice.value)
            .where(ProductPrice.product_id == Product.id, ProductPrice.tier == PriceTier.PUBLICO)
            .scalar_subquery()
        )
        order = price_sq.asc() if sort == "menor_preco" else price_sq.desc()
        stmt = stmt.order_by(order.nulls_last(), Product.name)
    elif sort == "relevancia" and q:
        stmt = stmt.order_by(
            exact_code_rank(q),
            name_prefix_rank(q),
            func.similarity(Product.search_text, normalize_search(q)).desc(),
            Product.name,
        )
    else:
        stmt = stmt.order_by(Product.name)

    stmt = stmt.offset((page - 1) * page_size).limit(page_size)
    products = db.scalars(stmt).unique().all()
    return [to_card(p, viewer) for p in products], total


def get_by_slug(db: Session, slug: str) -> Product | None:
    return db.scalar(
        select(Product)
        .where(Product.slug == slug, Product.status != ProductStatus.INATIVO)
        .options(
            *_load_options(),
            selectinload(Product.codes),
            selectinload(Product.media),
            joinedload(Product.substitute),
        )
    )


def get_many(db: Session, ids: list[int]) -> list[Product]:
    products = (
        db.scalars(
            select(Product)
            .where(Product.id.in_(ids), Product.status.in_(PUBLIC_STATUSES))
            .options(*_load_options(), selectinload(Product.codes), selectinload(Product.media))
        )
        .unique()
        .all()
    )
    order = {pid: i for i, pid in enumerate(ids)}
    return sorted(products, key=lambda p: order[p.id])


def filters(
    db: Session,
    *,
    q: str | None = None,
    department: str | None = None,
    category: str | None = None,
) -> FiltersOut:
    """Filtros técnicos montados a partir dos atributos cadastrados por departamento."""
    dept_stmt = (
        _base_filters(
            select(Department.slug, Department.name, func.count(Product.id)),
            q=q,
            department=None,
            category=category,
            attrs={},
            in_stock=False,
        )
        .group_by(Department.slug, Department.name)
        .order_by(Department.name)
    )
    departments = [DepartmentCount(slug=s, name=n, count=c) for s, n, c in db.execute(dept_stmt)]

    defs_stmt = (
        select(AttributeDefinition)
        .join(AttributeDefinition.department)
        .where(AttributeDefinition.filterable.is_(True))
        .options(joinedload(AttributeDefinition.department))
        .order_by(Department.name, AttributeDefinition.position)
    )
    if department:
        defs_stmt = defs_stmt.where(Department.slug == department)

    groups: list[FilterGroup] = []
    for d in db.scalars(defs_stmt):
        value_col = Product.attributes[d.key].astext
        stmt = _base_filters(
            select(value_col, func.count(Product.id)),
            q=q,
            department=d.department.slug,
            category=category,
            attrs={},
            in_stock=False,
        ).where(value_col.is_not(None), value_col != "")
        stmt = stmt.group_by(value_col).order_by(func.count(Product.id).desc(), value_col)
        values = [FilterValue(value=v, count=c) for v, c in db.execute(stmt)]
        if values:
            groups.append(
                FilterGroup(
                    key=d.key,
                    label=d.label,
                    unit=d.unit,
                    department=d.department.slug,
                    values=values,
                )
            )
    return FiltersOut(departments=departments, attributes=groups)


def list_departments(db: Session) -> list[Department]:
    return list(
        db.scalars(
            select(Department)
            .options(selectinload(Department.categories))
            .order_by(Department.name)
        )
    )


def suggest(db: Session, q: str, limit: int = 8) -> list[Product]:
    nq = normalize_search(q)
    if len(nq) < 2:
        return []
    stmt = (
        select(Product)
        .where(Product.status.in_(PUBLIC_STATUSES))
        .where(
            or_(
                Product.search_text.ilike(f"%{_escape_like(nq)}%", escape="\\"),
                func.similarity(Product.search_text, nq) > 0.15,
            )
        )
        .options(selectinload(Product.codes))
        .order_by(
            name_prefix_rank(q),
            func.similarity(Product.search_text, nq).desc(),
        )
        .limit(limit)
    )
    return list(db.scalars(stmt))
