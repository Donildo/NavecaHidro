"""Ajustes para hospedagem (Render): endereço do banco, senha dos usuários de teste, seed."""

import argparse

import pytest
from sqlalchemy import func, select

from app import cli, seed
from app.core.config import Settings
from app.core.security import verify_password
from app.models import ImportBatch, User


@pytest.mark.parametrize(
    "url",
    [
        "postgres://u:p@host:5432/naveca",
        "postgresql://u:p@host:5432/naveca",
        "postgresql+psycopg://u:p@host:5432/naveca",
    ],
)
def test_database_url_usa_psycopg(url):
    s = Settings(database_url=url, _env_file=None)
    assert s.database_url == "postgresql+psycopg://u:p@host:5432/naveca"


def _settings(**kw) -> Settings:
    return Settings(_env_file=None, **kw)


def test_producao_sem_senha_de_teste_recusa(db, monkeypatch):
    monkeypatch.setattr(seed, "get_settings", lambda: _settings(app_env="prod"))
    db.query(User).delete()
    db.commit()
    with pytest.raises(RuntimeError, match="DEMO_USERS_PASSWORD"):
        seed.seed_base(db)


def test_usuarios_de_teste_recebem_a_senha_configurada(db, monkeypatch):
    monkeypatch.setattr(
        seed, "get_settings", lambda: _settings(app_env="prod", demo_users_password="Segura-2026!")
    )
    db.query(User).delete()
    db.commit()
    seed.seed_base(db)
    admin = db.scalar(select(User).where(User.email == "admin@naveca.local"))
    assert verify_password("Segura-2026!", admin.password_hash)
    assert not verify_password("admin123", admin.password_hash)


def test_seed_se_vazio_nao_reimporta(db, monkeypatch, demo_catalog):
    # O catálogo de teste já tem peças (fixture do conftest).
    monkeypatch.setattr(cli, "SessionLocal", lambda: _NoClose(db))
    before = db.scalar(select(func.count(ImportBatch.id)))
    rc = cli.cmd_seed(argparse.Namespace(demo=True, se_vazio=True))
    assert rc == 0
    assert db.scalar(select(func.count(ImportBatch.id))) == before


class _NoClose:
    """Usa a sessão do teste dentro do `with SessionLocal() as db` do CLI."""

    def __init__(self, db):
        self.db = db

    def __enter__(self):
        return self.db

    def __exit__(self, *exc):
        return False
