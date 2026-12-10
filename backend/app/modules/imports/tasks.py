import logging

from app.core.db import SessionLocal
from app.worker import celery_app

log = logging.getLogger(__name__)


@celery_app.task(name="imports.commit_batch")
def commit_batch_task(batch_id: int) -> dict:
    from app.modules.imports.pipeline import commit_batch

    with SessionLocal() as db:
        try:
            batch = commit_batch(db, batch_id)
        except Exception:
            log.exception("Falha ao gravar o lote %s", batch_id)
            return {"batch_id": batch_id, "status": "falhou"}
        return {"batch_id": batch.id, "status": batch.status}
