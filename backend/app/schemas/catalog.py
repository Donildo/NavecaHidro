from decimal import Decimal

from pydantic import BaseModel, ConfigDict


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class DepartmentOut(ORM):
    slug: str
    name: str


class CategoryOut(ORM):
    slug: str
    name: str
    department: DepartmentOut


class PriceOut(BaseModel):
    """Preço já filtrado pelo perfil de quem está vendo.

    value = None com on_request = True significa "Sob consulta".
    cnpj_value só é preenchido para revenda CNPJ aprovada, vendedor ou admin.
    """

    value: Decimal | None
    cnpj_value: Decimal | None = None
    unit: str
    on_request: bool = False


class StockOut(ORM):
    status: str
    qty: Decimal
    lead_days: int | None = None


class CodeOut(ORM):
    type: str
    value: str


class MediaOut(ORM):
    type: str
    url: str


class ProductRef(ORM):
    sku: str
    slug: str
    name: str


class ProductCard(ORM):
    id: int
    sku: str
    slug: str
    name: str
    brand: str | None
    status: str
    category: CategoryOut
    attributes: dict
    sale_unit: str
    pack_qty: int | None
    fractionable: bool = False
    min_fraction: Decimal | None = None
    manufacturer_code: str | None = None
    technical_note: str | None = None  # alerta técnico (RF15), aparece no card
    price: PriceOut | None = None  # None = preço oculto para este visitante
    stock: StockOut | None


class SpecOut(BaseModel):
    """Uma especificação técnica já com o nome legível, na ordem do cadastro."""

    key: str
    label: str
    unit: str | None = None
    value: str


class ProductDetail(ProductCard):
    codes: list[CodeOut]
    media: list[MediaOut]
    substitute: ProductRef | None = None
    specs: list[SpecOut] = []


class Page[T](BaseModel):
    items: list[T]
    total: int
    page: int
    page_size: int


class FilterValue(BaseModel):
    value: str
    count: int


class FilterGroup(BaseModel):
    key: str
    label: str
    unit: str | None
    department: str
    values: list[FilterValue]


class DepartmentCount(BaseModel):
    slug: str
    name: str
    count: int


class FiltersOut(BaseModel):
    departments: list[DepartmentCount]
    attributes: list[FilterGroup]


class SuggestItem(BaseModel):
    sku: str
    slug: str
    name: str
    matched_code: str | None = None
