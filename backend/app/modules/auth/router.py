from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import func, select

from app.core.deps import DB, CurrentUser
from app.core.security import create_access_token, verify_password
from app.models import User
from app.schemas.auth import TokenOut, UserOut

router = APIRouter(prefix="/auth", tags=["Autenticação"])


@router.post("/login", response_model=TokenOut)
def login(db: DB, form: Annotated[OAuth2PasswordRequestForm, Depends()]):
    """Login com e-mail (campo `username`) e senha. Devolve um JWT."""
    user = db.scalar(select(User).where(func.lower(User.email) == form.username.lower()))
    if user is None or not user.is_active or not verify_password(form.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "E-mail ou senha incorretos")
    return TokenOut(access_token=create_access_token(user.id, user.role))


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser):
    return user
