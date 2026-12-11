"""Catálogo: departamentos, categorias, atributos técnicos e peças."""

from datetime import datetime
from decimal import Decimal
from enum import StrEnum

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class ProductStatus(StrEnum):
    ATIVO = "ativo"
    LANCAMENTO = "lancamento"
    INATIVO = "inativo"
    FORA_LINHA = "fora_linha"


# Status listados na loja. "fora_linha" fica oculto e a ficha redireciona para o substituto.
PUBLIC_STATUSES = (ProductStatus.ATIVO, ProductStatus.LANCAMENTO)


class PriceTier(StrEnum):
    PUBLICO = "publico"
    CNPJ = "cnpj"


class StockStatus(StrEnum):
    DISPONIVEL = "disponivel"
    BAIXO = "baixo"
    ENCOMENDA = "encomenda"
    INDISPONIVEL = "indisponivel"


class CodeType(StrEnum):
    EAN = "ean"
    FABRICANTE = "fabricante"
    EQUIVALENTE = "equivalente"


class Department(Base):
    __tablename__ = "departments"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(60), unique=True)
    name: Mapped[str] = mapped_column(String(120))

    categories: Mapped[list["Category"]] = relationship(back_populates="department")
    attributes: Mapped[list["AttributeDefinition"]] = relationship(
        back_populates="department", order_by="AttributeDefinition.position"
    )


class Category(Base):
    __tablename__ = "categories"
    __table_args__ = (UniqueConstraint("department_id", "slug"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    department_id: Mapped[int] = mapped_column(ForeignKey("departments.id"))
    slug: Mapped[str] = mapped_column(String(120))
    name: Mapped[str] = mapped_column(String(160))

    department: Mapped[Department] = relationship(back_populates="categories")


class AttributeDefinition(Base):
    """Campos técnicos que mudam conforme o departamento (RF01)."""

    __tablename__ = "attribute_definitions"
    __table_args__ = (UniqueConstraint("department_id", "key"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    department_id: Mapped[int] = mapped_column(ForeignKey("departments.id"))
    key: Mapped[str] = mapped_column(String(60))
    label: Mapped[str] = mapped_column(String(120))
    unit: Mapped[str | None] = mapped_column(String(20))
    filterable: Mapped[bool] = mapped_column(Boolean, default=True)
    required: Mapped[bool] = mapped_column(Boolean, default=False)
    position: Mapped[int] = mapped_column(Integer, default=0)

    department: Mapped[Department] = relationship(back_populates="attributes")


class Product(TimestampMixin, Base):
    __tablename__ = "products"
    __table_args__ = (
        Index(
            "ix_products_search_text_trgm",
            "search_text",
            postgresql_using="gin",
            postgresql_ops={"search_text": "gin_trgm_ops"},
        ),
        Index("ix_products_attributes", "attributes", postgresql_using="gin"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    sku: Mapped[str] = mapped_column(String(60), unique=True)
    slug: Mapped[str] = mapped_column(String(200), unique=True)
    name: Mapped[str] = mapped_column(String(255))
    brand: Mapped[str | None] = mapped_column(String(120))
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id"), index=True)
    status: Mapped[str] = mapped_column(String(20), default=ProductStatus.ATIVO, index=True)
    substitute_id: Mapped[int | None] = mapped_column(ForeignKey("products.id"))

    attributes: Mapped[dict] = mapped_column(JSONB, default=dict)
    technical_note: Mapped[str | None] = mapped_column(Text)  # RF15
    sale_unit: Mapped[str] = mapped_column(String(10), default="UN")
    pack_qty: Mapped[int | None] = mapped_column(Integer)
    fractionable: Mapped[bool] = mapped_column(Boolean, default=False)
    min_fraction: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))

    completeness_score: Mapped[int] = mapped_column(Integer, default=0)  # RF23
    # Texto sem acento com nome, marca, códigos e atributos. Usado pela busca (pg_trgm).
    search_text: Mapped[str] = mapped_column(Text, default="")
    source: Mapped[str | None] = mapped_column(String(60))  # "manual", "import:12", "erp"

    category: Mapped[Category] = relationship()
    substitute: Mapped["Product | None"] = relationship(remote_side="Product.id")
    codes: Mapped[list["ProductCode"]] = relationship(
        back_populates="product", cascade="all, delete-orphan"
    )
    prices: Mapped[list["ProductPrice"]] = relationship(
        back_populates="product", cascade="all, delete-orphan"
    )
    stock: Mapped["Stock | None"] = relationship(
        back_populates="product", cascade="all, delete-orphan", uselist=False
    )
    media: Mapped[list["ProductMedia"]] = relationship(
        back_populates="product", cascade="all, delete-orphan"
    )

    @property
    def manufacturer_code(self) -> str | None:
        return next((c.value for c in self.codes if c.type == CodeType.FABRICANTE), None)

    def price_for(self, tier: str) -> Decimal | None:
        return next((p.value for p in self.prices if p.tier == tier), None)


class ProductCode(Base):
    """Códigos extras da peça: EAN, código do fabricante, equivalentes (RF02)."""

    __tablename__ = "product_codes"
    __table_args__ = (
        UniqueConstraint("product_id", "type", "value"),
        Index(
            "ix_product_codes_value_trgm",
            "value",
            postgresql_using="gin",
            postgresql_ops={"value": "gin_trgm_ops"},
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"))
    type: Mapped[str] = mapped_column(String(20))
    value: Mapped[str] = mapped_column(String(80))

    product: Mapped[Product] = relationship(back_populates="codes")


class ProductPrice(Base):
    __tablename__ = "product_prices"
    __table_args__ = (UniqueConstraint("product_id", "tier"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"))
    tier: Mapped[str] = mapped_column(String(20))
    value: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    product: Mapped[Product] = relationship(back_populates="prices")


class Stock(Base):
    __tablename__ = "stock"

    product_id: Mapped[int] = mapped_column(
        ForeignKey("products.id", ondelete="CASCADE"), primary_key=True
    )
    qty: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=0)
    status: Mapped[str] = mapped_column(String(20), default=StockStatus.INDISPONIVEL)
    lead_days: Mapped[int | None] = mapped_column(Integer)
    synced_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    product: Mapped[Product] = relationship(back_populates="stock")


class ProductMedia(Base):
    __tablename__ = "product_media"

    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"))
    type: Mapped[str] = mapped_column(String(20))  # foto | desenho | datasheet
    url: Mapped[str] = mapped_column(String(500))
    position: Mapped[int] = mapped_column(Integer, default=0)

    product: Mapped[Product] = relationship(back_populates="media")
