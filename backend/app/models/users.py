from decimal import Decimal
from enum import StrEnum

from sqlalchemy import Boolean, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


class Role(StrEnum):
    ADMIN = "admin"
    SELLER = "seller"
    CUSTOMER = "customer"


class User(TimestampMixin, Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True)
    name: Mapped[str] = mapped_column(String(160))
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(20), default=Role.CUSTOMER)
    # "publico" ou "cnpj" (revenda aprovada)
    price_tier: Mapped[str] = mapped_column(String(20), default="publico")
    cnpj: Mapped[str | None] = mapped_column(String(18))
    max_discount_pct: Mapped[Decimal] = mapped_column(Numeric(5, 2), default=0)  # RF18
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
