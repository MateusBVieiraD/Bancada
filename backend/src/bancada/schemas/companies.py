from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, SecretStr, StringConstraints

Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)
]
Email = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        max_length=254,
        pattern=r"^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$",
    ),
]


class CompanyAdminCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name
    email: Email
    password: Annotated[SecretStr, Field(min_length=12, max_length=128)]


class CompanyCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name
    email: Email
    admin: CompanyAdminCreate


class CompanyUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name
    email: Email


class CompanyRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    email: str
    is_active: bool
