from datetime import datetime

from pydantic import BaseModel, ConfigDict


class BatchOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    file_name: str
    profile_name: str
    status: str
    total: int
    to_insert: int
    to_update: int
    errors: int
    warnings: int
    message: str | None
    column_map_used: dict
    created_at: datetime
    user_name: str | None = None


class RowOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    row_number: int
    action: str
    raw: dict
    normalized: dict
    messages: list


class ProfileIn(BaseModel):
    column_map: dict[str, str]
    defaults: dict = {}


class ProfileOut(ProfileIn):
    model_config = ConfigDict(from_attributes=True)

    name: str
