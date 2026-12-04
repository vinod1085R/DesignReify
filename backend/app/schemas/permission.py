from pydantic import BaseModel, ConfigDict, Field


class PermissionUpdate(BaseModel):
    permission_key: str = Field(min_length=3, max_length=100)
    is_enabled: bool


class PermissionResponse(BaseModel):
    permission_key: str
    is_enabled: bool

    model_config = ConfigDict(from_attributes=True)


class UserPermissionsResponse(BaseModel):
    user_id: str
    permissions: dict[str, bool]