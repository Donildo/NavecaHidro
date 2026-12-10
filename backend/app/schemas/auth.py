from pydantic import BaseModel, ConfigDict, EmailStr


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    name: str
    role: str
    price_tier: str
    cnpj: str | None
