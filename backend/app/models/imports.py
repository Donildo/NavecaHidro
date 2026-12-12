"""Importação em massa (RF12): perfis de mapeamento, lotes e linhas."""

from enum import StrEnum
from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin

if TYPE_CHECKING:
    from app.models.users import User


class BatchStatus(StrEnum):
    VALIDATED = "validado"  # prévia pronta, aguardando confirmação
    QUEUED = "na_fila"
    RUNNING = "processando"
    DONE = "concluido"
    FAILED = "falhou"


class RowAction(StrEnum):
    INSERT = "inserir"
    UPDATE = "atualizar"
    SKIP = "ignorar"
    ERROR = "erro"


class ImportProfile(TimestampMixin, Base):
    """Liga as colunas de uma planilha aos campos do sistema."""

    __tablename__ = "import_profiles"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80), unique=True)
    # {"DESCRIÇÃO": "name", "CÓD": "sku", "VL VENDA": "price_publico", "BITOLA": "attr:bitola"}
    column_map: Mapped[dict] = mapped_column(JSONB, default=dict)
    # {"department": "eletrica", "sale_unit": "UN", "create_categories": true}
    defaults: Mapped[dict] = mapped_column(JSONB, default=dict)


class ImportBatch(TimestampMixin, Base):
    __tablename__ = "import_batches"

    id: Mapped[int] = mapped_column(primary_key=True)
    file_name: Mapped[str] = mapped_column(String(255))
    file_path: Mapped[str] = mapped_column(String(500))
    file_hash: Mapped[str] = mapped_column(String(64), index=True)
    profile_name: Mapped[str] = mapped_column(String(80))
    status: Mapped[str] = mapped_column(String(20), default=BatchStatus.VALIDATED)
    column_map_used: Mapped[dict] = mapped_column(JSONB, default=dict)
    total: Mapped[int] = mapped_column(Integer, default=0)
    to_insert: Mapped[int] = mapped_column(Integer, default=0)
    to_update: Mapped[int] = mapped_column(Integer, default=0)
    errors: Mapped[int] = mapped_column(Integer, default=0)
    warnings: Mapped[int] = mapped_column(Integer, default=0)
    message: Mapped[str | None] = mapped_column(Text)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))

    rows: Mapped[list["ImportRow"]] = relationship(
        back_populates="batch", cascade="all, delete-orphan", order_by="ImportRow.row_number"
    )
    user: Mapped["User | None"] = relationship()

    @property
    def user_name(self) -> str | None:
        return self.user.name if self.user else None


class ImportRow(Base):
    __tablename__ = "import_rows"

    id: Mapped[int] = mapped_column(primary_key=True)
    batch_id: Mapped[int] = mapped_column(
        ForeignKey("import_batches.id", ondelete="CASCADE"), index=True
    )
    row_number: Mapped[int] = mapped_column(Integer)  # número da linha na planilha original
    raw: Mapped[dict] = mapped_column(JSONB)
    normalized: Mapped[dict] = mapped_column(JSONB, default=dict)
    action: Mapped[str] = mapped_column(String(20))
    messages: Mapped[list] = mapped_column(JSONB, default=list)

    batch: Mapped[ImportBatch] = relationship(back_populates="rows")
