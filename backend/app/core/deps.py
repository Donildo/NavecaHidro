from typing import Annotated

import jwt
from fastapi import Depends, Header, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.security import decode_token
from app.models import Role, User
from app.modules.pricing.service import Viewer, viewer_for

oauth2 = OAuth2PasswordBearer(tokenUrl="/auth/login", auto_error=False)

DB = Annotated[Session, Depends(get_db)]


def _user_from_token(db: Session, token: str) -> User | None:
    """Usuário ativo dono do token, ou None se o token for inválido, vencido ou de inativo."""
    try:
        payload = decode_token(token)
    except jwt.PyJWTError:
        return None
    user = db.get(User, int(payload["sub"]))
    return user if user is not None and user.is_active else None


def get_optional_user(db: DB, token: Annotated[str | None, Depends(oauth2)]) -> User | None:
    """Para as páginas públicas: token vencido ou inválido vale como visitante.

    Assim um cookie de login antigo nunca derruba o catálogo.
    """
    return _user_from_token(db, token) if token else None


def get_current_user(db: DB, token: Annotated[str | None, Depends(oauth2)]) -> User:
    if not token:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, "Faça login", headers={"WWW-Authenticate": "Bearer"}
        )
    user = _user_from_token(db, token)
    if user is None:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "Sessão expirada ou inválida. Entre de novo.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def require_admin(user: Annotated[User, Depends(get_current_user)]) -> User:
    if user.role != Role.ADMIN:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Acesso restrito ao administrador")
    return user


def get_viewer(
    user: Annotated[User | None, Depends(get_optional_user)],
    price_view: Annotated[str | None, Header(alias="X-Price-View")] = None,
) -> Viewer:
    """Quem vê preço CNPJ pode pedir para ver só o público (ex.: vendedor no balcão)."""
    return viewer_for(user, price_view)


CurrentUser = Annotated[User, Depends(get_current_user)]
AdminUser = Annotated[User, Depends(require_admin)]
CurrentViewer = Annotated[Viewer, Depends(get_viewer)]
