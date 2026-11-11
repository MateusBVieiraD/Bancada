from email.errors import HeaderParseError
from email.headerregistry import Address
from typing import Annotated
from uuid import UUID

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, SecretStr

from bancada.models import CompanyRole
from bancada.schemas.companies import Email, Name


def validate_invitation_email(value: str) -> str:
    try:
        Address(addr_spec=value)
    except (ValueError, HeaderParseError) as error:
        raise ValueError("Informe um único endereço de e-mail válido.") from error
    return value


InvitationEmail = Annotated[Email, AfterValidator(validate_invitation_email)]


class UserCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name
    email: InvitationEmail
    role: CompanyRole


class UserInvitationAccept(BaseModel):
    model_config = ConfigDict(extra="forbid")

    token: Annotated[SecretStr, Field(min_length=43, max_length=43)]
    password: Annotated[SecretStr, Field(min_length=12, max_length=128)]


class UserUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name
    email: InvitationEmail
    role: CompanyRole


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    company_id: UUID
    name: str
    email: str
    role: CompanyRole
    is_active: bool
