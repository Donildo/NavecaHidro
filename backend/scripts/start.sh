#!/bin/sh
# Início do backend em hospedagens com um único processo (Render gratuito):
# migra o banco, cria os dados iniciais (só o que faltar) e sobe a API.
# A importação de planilhas roda dentro da API (TASKS_EAGER=true), sem Redis nem worker.
set -e
alembic upgrade head
python -m app.cli seed --demo --se-vazio
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" --proxy-headers --forwarded-allow-ips="*"
