from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.core.config import get_settings
from app.core.deps import DB
from app.modules.admin.router import router as admin_router
from app.modules.auth.router import router as auth_router
from app.modules.cart.router import router as cart_router
from app.modules.catalog.router import router as catalog_router
from app.modules.imports.router import profiles_router
from app.modules.imports.router import router as imports_router

settings = get_settings()
settings.check_production()

app = FastAPI(
    title="Naveca · API do Catálogo",
    version="0.1.0",
    description="Catálogo online Naveca Elétrica e Hidráulica: loja, admin e importação.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(catalog_router)
app.include_router(cart_router)
app.include_router(admin_router)
app.include_router(imports_router)
app.include_router(profiles_router)


@app.get("/health", tags=["Infra"])
def health(db: DB) -> dict:
    db.execute(text("SELECT 1"))
    return {"status": "ok", "env": settings.app_env}
