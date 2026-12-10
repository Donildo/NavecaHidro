from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.security import decode_token
from app.models import Role, User
from app.modules.pricing.service import Viewer, viewer_for

oauth2 = OAuth2PasswordBearer(tokenUrl="/auth/login", auto_error=False)

DB = Annotated[Session, Depends(get_db)]


def get_optional_user(db: DB, token: Annotated[str | None, Depends(oauth2)]) -> User | None:
    if not token:
        return None
    try:
        payload = decode_token(token)
    except jwt.PyJWTError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Token inválido ou expirado") from None
    user = db.get(User, int(payload["sub"]))
    if user is None or not user.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Usuário inativo")
    return user


def get_current_user(user: Annotated[User | None, Depends(get_optional_user)]) -> User:
    if user is None:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, "Faça login", headers={"WWW-Authenticate": "Bearer"}
        )
    return user


def require_admin(user: Annotated[User, Depends(get_current_user)]) -> User:
    if user.role != Role.ADMIN:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Acesso restrito ao administrador")
    return user


def get_viewer(user: Annotated[User | None, Depends(get_optional_user)]) -> Viewer:
    return viewer_for(user)


CurrentUser = Annotated[User, Depends(get_current_user)]
AdminUser = Annotated[User, Depends(require_admin)]
CurrentViewer = Annotated[Viewer, Depends(get_viewer)]
