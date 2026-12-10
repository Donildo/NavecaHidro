from sqlalchemy.orm import Session

from app.core.text import normalize_search
from app.models import SearchLog


def log_search(db: Session, term: str, results: int, viewer_tier: str | None) -> None:
    """Grava a busca para os relatórios de demanda (RF24). Nunca derruba a requisição."""
    term = term.strip()[:255]
    if not term:
        return
    try:
        db.add(
            SearchLog(
                term=term,
                normalized_term=normalize_search(term)[:255],
                results=results,
                viewer_tier=viewer_tier,
            )
        )
        db.commit()
    except Exception:  # noqa: BLE001 - log de busca é secundário
        db.rollback()
