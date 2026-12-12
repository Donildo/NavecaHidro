"""Os testes usam o banco naveca_test (criado pelo docker-compose) e rodam importações
de forma síncrona (TASKS_EAGER), sem precisar de worker."""

import os

os.environ["DATABASE_URL"] = os.environ.get(
    "TEST_DATABASE_URL", "postgresql+psycopg://naveca:naveca@localhost:5440/naveca_test"
)
os.environ["TASKS_EAGER"] = "true"
os.environ["PUBLIC_PRICES_VISIBLE"] = "true"

from functools import lru_cache  # noqa: E402
from pathlib import Path  # noqa: E402

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

import app.seed as seed_module  # noqa: E402
from app.core.config import get_settings  # noqa: E402
from app.core.db import SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Base  # noqa: E402
from app.modules.auth import limiter  # noqa: E402
from app.modules.imports.pipeline import analyze_file, commit_batch  # noqa: E402
from app.seed import link_demo_substitutes, seed_base  # noqa: E402

# argon2 é lento de propósito; nos testes a mesma senha é recriada a cada teste
seed_module.hash_password = lru_cache(seed_module.hash_password)

SAMPLES = Path(__file__).resolve().parent.parent / "amostras"


@pytest.fixture(scope="session", autouse=True)
def _schema(tmp_path_factory):
    get_settings().storage_dir = str(tmp_path_factory.mktemp("storage"))
    with engine.begin() as conn:
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS pg_trgm"))
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield
    Base.metadata.drop_all(engine)


@pytest.fixture(autouse=True)
def _clean_db():
    tables = ", ".join(t.name for t in Base.metadata.sorted_tables)
    with engine.begin() as conn:
        conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
    with SessionLocal() as db:
        seed_base(db)
    limiter.reset()
    yield


@pytest.fixture
def db():
    with SessionLocal() as session:
        yield session


@pytest.fixture
def demo_catalog(db):
    batch = analyze_file(db, SAMPLES / "produtos_exemplo.csv")
    commit_batch(db, batch.id)
    link_demo_substitutes(db)
    return batch


@pytest.fixture
def client():
    return TestClient(app)


def _token(client: TestClient, email: str, password: str) -> dict:
    r = client.post("/auth/login", data={"username": email, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture
def admin_headers(client):
    return _token(client, "admin@naveca.local", "admin123")


@pytest.fixture
def cnpj_headers(client):
    return _token(client, "revenda@naveca.local", "revenda123")
