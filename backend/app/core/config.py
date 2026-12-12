from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEV_SECRET = "dev-somente-local-troque-este-segredo-em-producao"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "dev"
    database_url: str = "postgresql+psycopg://naveca:naveca@localhost:5440/naveca"
    redis_url: str = "redis://localhost:6390/0"

    jwt_secret: str = DEV_SECRET
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 480
    # Erros de senha seguidos por e-mail antes de bloquear o login por um tempo
    login_max_failures: int = 5
    login_block_minutes: int = 15

    public_prices_visible: bool = True
    tasks_eager: bool = False
    storage_dir: str = "./storage"
    cors_origins: str = "http://localhost:3000"
    whatsapp_number: str = "5511999999999"

    # Senha dos usuários de teste (admin@naveca.local etc.). Obrigatória em produção:
    # sem ela, os usuários de teste não são criados com as senhas conhecidas de desenvolvimento.
    demo_users_password: str | None = None

    max_upload_mb: int = 20
    # Saldo igual ou abaixo deste valor aparece como "Baixo estoque"
    low_stock_threshold: int = 15

    @field_validator("database_url")
    @classmethod
    def _psycopg_driver(cls, v: str) -> str:
        """Render, Heroku e afins entregam postgres:// ou postgresql://; o SQLAlchemy
        precisa saber que o driver é o psycopg 3."""
        for prefix in ("postgres://", "postgresql://"):
            if v.startswith(prefix):
                return "postgresql+psycopg://" + v[len(prefix) :]
        return v

    def check_production(self) -> None:
        if self.app_env == "prod" and self.jwt_secret == DEV_SECRET:
            raise RuntimeError(
                "Defina JWT_SECRET (ex.: openssl rand -hex 32) antes de rodar em produção"
            )

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
