"""Pipeline ETL de importação (RF12).

    analyze_file()  ->  lê, mapeia, normaliza e valida. Grava o lote com a prévia
                        de cada linha (inserir / atualizar / erro). NÃO mexe nos produtos.
    commit_batch()  ->  aplica as linhas válidas de um lote já analisado (upsert por SKU).

A carga inicial da planilha e as importações pela tela do admin usam exatamente
o mesmo código. A sincronização com o ERP também deve passar por aqui.
"""

import hashlib
from collections.abc import Callable
from dataclasses import dataclass, field
from decimal import Decimal
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import get_settings
from app.core.text import normalize_search, slugify
from app.models import (
    AttributeDefinition,
    BatchStatus,
    Category,
    CodeType,
    Department,
    ImportBatch,
    ImportProfile,
    ImportRow,
    PriceTier,
    Product,
    ProductCode,
    ProductPrice,
    RowAction,
    Stock,
    StockStatus,
)
from app.modules.catalog.indexing import refresh_derived
from app.modules.imports import normalizers as N
from app.modules.imports.mapping import ATTR_PREFIX, FIELDS, resolve_mapping
from app.modules.imports.readers import read_table

DEFAULT_PROFILE = "padrao"
FALLBACK_CATEGORY = "Diversos"
CHUNK = 200

FIELD_PARSERS: dict[str, Callable[[object], object]] = {
    "sku": N.clean_text,
    "name": N.clean_text,
    "brand": N.clean_text,
    "department": N.clean_text,
    "category": N.clean_text,
    "ean": N.normalize_ean,
    "manufacturer_code": N.clean_text,
    "equivalent_codes": N.split_codes,
    "price_publico": N.parse_price,
    "price_cnpj": N.parse_price,
    "stock_qty": N.parse_decimal,
    "lead_days": N.parse_int,
    "sale_unit": N.normalize_unit,
    "pack_qty": N.parse_int,
    "status": N.normalize_status,
    "technical_note": N.clean_text,
    "fractionable": N.parse_bool,
    "min_fraction": N.parse_decimal,
}


def file_sha256(path: str | Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


@dataclass
class Ctx:
    departments: dict[str, Department]  # slug normalizado / nome normalizado -> depto
    attr_aliases: dict[str, str]  # "diametro nominal" -> "attr:diametro"
    defaults: dict
    existing_skus: set[str] = field(default_factory=set)


def _load_ctx(db: Session, defaults: dict) -> Ctx:
    depts = db.scalars(select(Department)).all()
    by_key: dict[str, Department] = {}
    for d in depts:
        by_key[normalize_search(d.slug)] = d
        by_key[normalize_search(d.name)] = d
    aliases: dict[str, str] = {}
    for a in db.scalars(select(AttributeDefinition)):
        aliases.setdefault(normalize_search(a.key), ATTR_PREFIX + a.key)
        aliases.setdefault(normalize_search(a.label), ATTR_PREFIX + a.key)
    return Ctx(departments=by_key, attr_aliases=aliases, defaults=defaults or {})


def _msg(level: str, text: str, column: str | None = None) -> dict:
    return {"nivel": level, "coluna": column, "mensagem": text}


def normalize_row(
    raw: dict[str, str | None], colmap: dict[str, str], ctx: Ctx
) -> tuple[dict, list[dict]]:
    """Converte uma linha crua em campos do sistema. Devolve (normalizado, mensagens)."""
    out: dict = {}
    attrs: dict[str, str] = {}
    msgs: list[dict] = []

    for header, fld in colmap.items():
        value = raw.get(header)
        try:
            if fld.startswith(ATTR_PREFIX):
                v = N.normalize_measure(value)
                if v is not None:
                    attrs[fld.removeprefix(ATTR_PREFIX)] = v
            else:
                parsed = FIELD_PARSERS[fld](value)
                if parsed not in (None, []):
                    out[fld] = parsed
        except ValueError as e:
            msgs.append(_msg("erro", str(e), header))

    # valores padrão do perfil (ex.: {"sale_unit": "UN", "department": "eletrica"})
    for k, v in ctx.defaults.items():
        if k in FIELDS and k not in out and v not in (None, ""):
            out[k] = v

    if attrs:
        out["attributes"] = attrs

    # SKU é obrigatório; padroniza em maiúsculas sem espaços
    if "sku" in out:
        out["sku"] = str(out["sku"]).strip().upper().replace(" ", "")
        if str(out["sku"]).endswith(".0") and str(out["sku"])[:-2].isdigit():
            out["sku"] = str(out["sku"])[:-2]  # "1234.0" que veio de célula numérica
    else:
        msgs.append(_msg("erro", "SKU / código interno vazio"))

    # Departamento: coluna, padrão do perfil ou palavras-chave no nome/categoria
    if "department" in out:
        dept = ctx.departments.get(normalize_search(str(out["department"])))
        if dept is None:
            msgs.append(_msg("erro", f"departamento desconhecido: {out['department']!r}"))
        else:
            out["department"] = dept.slug
    else:
        guessed = N.guess_department(out.get("name"), out.get("category"))
        if guessed and normalize_search(guessed) in ctx.departments:
            out["department"] = guessed
            msgs.append(_msg("aviso", f"departamento deduzido pelo nome: {guessed}"))

    pub, cnpj = out.get("price_publico"), out.get("price_cnpj")
    if pub is not None and pub == 0:
        msgs.append(_msg("aviso", "preço público zerado; a peça aparecerá como 'Sob consulta'"))
        out.pop("price_publico")
    if pub and cnpj and cnpj > pub:
        msgs.append(_msg("aviso", "preço CNPJ maior que o preço público"))
    if out.get("fractionable") and not out.get("min_fraction"):
        msgs.append(_msg("aviso", "vende fracionado mas sem fração mínima"))

    return out, msgs


def _jsonable(d: dict) -> dict:
    return {k: (str(v) if isinstance(v, Decimal) else v) for k, v in d.items()}


def load_profile(db: Session, name: str) -> ImportProfile:
    profile = db.scalar(select(ImportProfile).where(ImportProfile.name == name))
    if profile is None:
        if name != DEFAULT_PROFILE:
            raise ValueError(f"Perfil de importação '{name}' não existe")
        profile = ImportProfile(name=DEFAULT_PROFILE, column_map={}, defaults={})
    return profile


def analyze_file(
    db: Session,
    path: str | Path,
    *,
    file_name: str | None = None,
    profile_name: str = DEFAULT_PROFILE,
    sheet: str | None = None,
    user_id: int | None = None,
) -> ImportBatch:
    path = Path(path)
    profile = load_profile(db, profile_name)
    ctx = _load_ctx(db, profile.defaults)

    batch = ImportBatch(
        file_name=file_name or path.name,
        file_path=str(path),
        file_hash=file_sha256(path),
        profile_name=profile.name,
        user_id=user_id,
    )
    db.add(batch)

    try:
        table = read_table(path, sheet=sheet or profile.defaults.get("sheet"))
    except ValueError as e:
        batch.status, batch.message = BatchStatus.FAILED, str(e)
        db.commit()
        return batch

    colmap = resolve_mapping(
        table.headers,
        profile.column_map,
        ctx.attr_aliases,
        auto=profile.defaults.get("auto_map", True),
    )
    batch.column_map_used = colmap
    ignored = [h for h in table.headers if h not in colmap]

    if "sku" not in colmap.values() and "sku" not in profile.defaults:
        batch.status = BatchStatus.FAILED
        batch.message = (
            "Coluna de código interno (SKU) não encontrada. "
            f"Colunas lidas: {', '.join(table.headers)}. "
            "Crie um perfil de importação indicando qual coluna é o SKU."
        )
        db.commit()
        return batch

    normalized_rows = [(n, raw, *normalize_row(raw, colmap, ctx)) for n, raw in table.rows]
    skus = [r[2]["sku"] for r in normalized_rows if "sku" in r[2]]
    existing = (
        set(db.scalars(select(Product.sku).where(Product.sku.in_(skus))).all()) if skus else set()
    )

    seen: dict[str, int] = {}
    for row_number, raw, norm, msgs in normalized_rows:
        sku = norm.get("sku")
        if sku and sku in seen:
            msgs.append(_msg("erro", f"SKU repetido na planilha (já aparece na linha {seen[sku]})"))
        elif sku:
            seen[sku] = row_number

        is_update = sku in existing
        if not is_update:
            if "name" not in norm:
                msgs.append(_msg("erro", "peça nova sem nome/descrição"))
            if "department" not in norm and not any(
                m["mensagem"].startswith("departamento") for m in msgs
            ):
                msgs.append(
                    _msg(
                        "erro",
                        "não foi possível identificar o departamento (Hidráulica/Elétrica); "
                        "adicione a coluna 'Departamento' ou um padrão no perfil",
                    )
                )

        if any(m["nivel"] == "erro" for m in msgs):
            action = RowAction.ERROR
        elif is_update:
            action = RowAction.UPDATE
        else:
            action = RowAction.INSERT

        batch.rows.append(
            ImportRow(
                row_number=row_number,
                raw=raw,
                normalized=_jsonable(norm),
                action=action,
                messages=msgs,
            )
        )

    batch.total = len(batch.rows)
    batch.to_insert = sum(r.action == RowAction.INSERT for r in batch.rows)
    batch.to_update = sum(r.action == RowAction.UPDATE for r in batch.rows)
    batch.errors = sum(r.action == RowAction.ERROR for r in batch.rows)
    batch.warnings = sum(1 for r in batch.rows if any(m["nivel"] == "aviso" for m in r.messages))
    info = [
        f"Aba: {table.sheet}" if table.sheet else None,
        f"cabeçalho na linha {table.header_row}",
    ]
    if ignored:
        info.append(f"colunas ignoradas: {', '.join(ignored)}")
    batch.message = "; ".join(i for i in info if i)
    batch.status = BatchStatus.VALIDATED
    db.commit()
    return batch


# --------------------------------------------------------------------------- gravação


class _Cache:
    def __init__(self, db: Session):
        self.db = db
        self.depts = {d.slug: d for d in db.scalars(select(Department))}
        self.cats: dict[tuple[int, str], Category] = {
            (c.department_id, c.slug): c for c in db.scalars(select(Category))
        }

    def category(self, dept_slug: str, name: str | None) -> Category:
        dept = self.depts[dept_slug]
        name = name or FALLBACK_CATEGORY
        key = (dept.id, slugify(name))
        if key not in self.cats:
            cat = Category(department=dept, slug=key[1], name=name)
            self.db.add(cat)
            self.db.flush()
            self.cats[key] = cat
        return self.cats[key]


def _unique_slug(db: Session, name: str, sku: str, product_id: int | None) -> str:
    base = slugify(name) or slugify(sku)
    for candidate in (base, f"{base}-{slugify(sku)}"):
        other = db.scalar(select(Product.id).where(Product.slug == candidate))
        if other is None or other == product_id:
            return candidate
    return f"{base}-{slugify(sku)}-{product_id or 'n'}"


def _set_code(product: Product, type_: str, values: list[str]) -> None:
    """Deixa a peça com exatamente estes códigos do tipo informado.

    Códigos que já existem são mantidos (e não apagados e recriados), senão o banco
    tentaria inserir o novo antes de remover o antigo e violaria a chave única.
    """
    wanted = list(dict.fromkeys(values))
    kept = [c for c in product.codes if c.type != type_ or c.value in wanted]
    have = {c.value for c in kept if c.type == type_}
    product.codes[:] = kept + [ProductCode(type=type_, value=v) for v in wanted if v not in have]


def _set_price(product: Product, tier: str, value: Decimal) -> None:
    current = next((p for p in product.prices if p.tier == tier), None)
    if current is None:
        product.prices.append(ProductPrice(tier=tier, value=value))
    else:
        current.value = value


def _stock_status(qty: Decimal, lead_days: int | None) -> str:
    if qty <= 0:
        return StockStatus.ENCOMENDA if lead_days else StockStatus.INDISPONIVEL
    if qty <= get_settings().low_stock_threshold:
        return StockStatus.BAIXO
    return StockStatus.DISPONIVEL


def apply_row(
    db: Session, cache: _Cache, norm: dict, product: Product | None, source: str
) -> Product:
    is_new = product is None

    # Categoria primeiro: criar uma categoria nova faz flush, e a peça ainda não pode
    # estar na sessão sem slug/categoria.
    category = None
    if is_new or "department" in norm or "category" in norm:
        dept_slug = norm.get("department") or product.category.department.slug
        category = cache.category(dept_slug, norm.get("category"))

    if product is None:
        product = Product(
            sku=norm["sku"],
            name=norm["name"],
            slug=_unique_slug(db, norm["name"], norm["sku"], None),
            category=category,
            attributes={},
            codes=[],
            prices=[],
            media=[],
        )
        db.add(product)
    elif category is not None:
        product.category = category

    for attr in (
        "name",
        "brand",
        "technical_note",
        "sale_unit",
        "pack_qty",
        "status",
        "fractionable",
    ):
        if attr in norm:
            setattr(product, attr, norm[attr])
    if "min_fraction" in norm:
        product.min_fraction = Decimal(norm["min_fraction"])

    if "attributes" in norm:
        product.attributes = {**(product.attributes or {}), **norm["attributes"]}

    if "ean" in norm:
        _set_code(product, CodeType.EAN, [norm["ean"]])
    if "manufacturer_code" in norm:
        _set_code(product, CodeType.FABRICANTE, [norm["manufacturer_code"]])
    if "equivalent_codes" in norm:
        _set_code(product, CodeType.EQUIVALENTE, norm["equivalent_codes"])

    if "price_publico" in norm:
        _set_price(product, PriceTier.PUBLICO, Decimal(norm["price_publico"]))
    if "price_cnpj" in norm:
        _set_price(product, PriceTier.CNPJ, Decimal(norm["price_cnpj"]))

    if "stock_qty" in norm or "lead_days" in norm:
        if product.stock is None:
            product.stock = Stock(qty=Decimal(0))
        if "stock_qty" in norm:
            product.stock.qty = Decimal(norm["stock_qty"])
        if "lead_days" in norm:
            product.stock.lead_days = norm["lead_days"]
        product.stock.status = _stock_status(product.stock.qty, product.stock.lead_days)

    product.source = source
    if not is_new and "name" in norm:
        product.slug = _unique_slug(db, product.name, product.sku, product.id)
    db.flush()
    refresh_derived(db, product)
    return product


def commit_batch(db: Session, batch_id: int) -> ImportBatch:
    batch = db.get(ImportBatch, batch_id)
    if batch is None:
        raise ValueError(f"Lote {batch_id} não encontrado")
    if batch.status not in (BatchStatus.VALIDATED, BatchStatus.QUEUED):
        raise ValueError(f"Lote {batch_id} está '{batch.status}' e não pode ser gravado")

    batch.status = BatchStatus.RUNNING
    db.commit()

    rows = db.scalars(
        select(ImportRow)
        .where(
            ImportRow.batch_id == batch.id,
            ImportRow.action.in_([RowAction.INSERT, RowAction.UPDATE]),
        )
        .order_by(ImportRow.row_number)
    ).all()

    try:
        cache = _Cache(db)
        source = f"import:{batch.id}"
        inserted = updated = 0
        for start in range(0, len(rows), CHUNK):
            chunk = rows[start : start + CHUNK]
            skus = [r.normalized["sku"] for r in chunk]
            products = {
                p.sku: p
                for p in db.scalars(
                    select(Product)
                    .where(Product.sku.in_(skus))
                    .options(
                        selectinload(Product.codes),
                        selectinload(Product.prices),
                        selectinload(Product.media),
                        selectinload(Product.stock),
                    )
                )
            }
            for row in chunk:
                existing = products.get(row.normalized["sku"])
                apply_row(db, cache, row.normalized, existing, source)
                if existing is None:
                    inserted += 1
                else:
                    updated += 1
            db.flush()
        # Uma única transação: se qualquer linha falhar, nada do lote é gravado.
        batch.to_insert, batch.to_update = inserted, updated
        batch.status = BatchStatus.DONE
        db.commit()
    except Exception as e:
        db.rollback()
        batch = db.get(ImportBatch, batch_id)
        batch.status = BatchStatus.FAILED
        batch.message = f"Erro ao gravar: {e}"
        db.commit()
        raise
    return batch
