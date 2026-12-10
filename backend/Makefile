# Atalhos do backend Naveca. Use "make <comando>".
DC = docker compose
RUN = $(DC) exec api

.PHONY: up down logs ps seed importar previa migrar migracao test lint shell psql

up:            ## Sobe banco, Redis, API e worker (http://localhost:8000/docs)
	$(DC) up -d --build

down:          ## Para tudo (os dados do banco são mantidos)
	$(DC) down

logs:          ## Acompanha os logs da API e do worker
	$(DC) logs -f api worker

ps:
	$(DC) ps

seed:          ## Dados iniciais + 12 produtos de exemplo do protótipo
	$(RUN) python -m app.cli seed --demo

previa:        ## Só valida uma planilha. Ex.: make previa ARQ=amostras/minha.xlsx
	$(RUN) python -m app.cli importar $(ARQ) --dry-run $(if $(ABA),--aba "$(ABA)")

importar:      ## Valida e grava. Ex.: make importar ARQ=amostras/minha.xlsx
	$(RUN) python -m app.cli importar $(ARQ) $(if $(ABA),--aba "$(ABA)")

migrar:        ## Aplica migrações pendentes
	$(RUN) alembic upgrade head

migracao:      ## Gera migração após mudar models. Ex.: make migracao MSG="add orcamentos"
	.venv/bin/alembic revision --autogenerate -m "$(MSG)"

test:          ## Roda os testes (precisa do banco no ar e do .venv)
	.venv/bin/pytest

lint:
	.venv/bin/ruff check app tests && .venv/bin/ruff format --check app tests

shell:
	$(RUN) bash

psql:
	$(DC) exec db psql -U naveca
