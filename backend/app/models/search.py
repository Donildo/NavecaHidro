from datetime import datetime

from sqlalchemy import DateTime, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class SearchLog(Base):
    """Cada busca feita na loja; alimenta os relatórios de demanda (RF24)."""

    __tablename__ = "search_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    term: Mapped[str] = mapped_column(String(255))
    normalized_term: Mapped[str] = mapped_column(String(255), index=True)
    results: Mapped[int] = mapped_column(Integer)
    viewer_tier: Mapped[str | None] = mapped_column(String(20))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), index=True
    )
