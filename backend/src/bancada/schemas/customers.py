from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, StringConstraints

from bancada.schemas.companies import Email, Name

Phone = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        max_length=32,
        pattern=r"^\+?(?:[ ()-]*[0-9]){11,}[ ()-]*$",
    ),
]


class CustomerWrite(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name
    phone: Phone
    email: Email


class CustomerRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    company_id: UUID
    name: str
    phone: str
    email: str
    created_at: datetime
    updated_at: datetime
