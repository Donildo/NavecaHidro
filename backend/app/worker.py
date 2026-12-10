"""Worker Celery: roda as tarefas pesadas (gravação de importações, sync ERP).

Iniciar:  celery -A app.worker worker --loglevel=info
Com TASKS_EAGER=true as tarefas rodam dentro da própria API (sem Redis/worker).
"""

from celery import Celery

from app.core.config import get_settings

settings = get_settings()

celery_app = Celery("naveca", broker=settings.redis_url, backend=settings.redis_url)
celery_app.conf.update(
    task_always_eager=settings.tasks_eager,
    task_eager_propagates=False,
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="America/Sao_Paulo",
    task_acks_late=True,
    worker_prefetch_multiplier=1,
)
celery_app.autodiscover_tasks(["app.modules.imports"])

app = celery_app  # nome que o comando "celery -A app.worker" procura
