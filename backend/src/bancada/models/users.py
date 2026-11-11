from datetime import datetime
from enum import StrEnum
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import (
    CheckConstraint, DateTime, Enum, ForeignKey, Index, String, UniqueConstraint, Uuid,
    false, func, true,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from bancada.database.base import Base

if TYPE_CHECKING:
    from bancada.models.companies import Company


class CompanyRole(StrEnum):
    ADMIN = "admin"
    TECHNICIAN = "technician"
    ATTENDANT = "attendant"


class User(Base):
    __tablename__ = "users"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    company_id: Mapped[UUID] = mapped_column(
        ForeignKey("companies.id"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    email: Mapped[str] = mapped_column(String(254), nullable=False)
    password_hash: Mapped[str | None] = mapped_column(String(255))
    invitation_token_digest: Mapped[str | None] = mapped_column(String(64))
    invitation_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    role: Mapped[CompanyRole] = mapped_column(
        Enum(
            CompanyRole,
            name="company_role",
            native_enum=False,
            create_constraint=True,
            validate_strings=True,
            values_callable=lambda roles: [role.value for role in roles],
        ),
        nullable=False,
    )
    is_active: Mapped[bool] = mapped_column(nullable=False, server_default=true())
    is_platform_admin: Mapped[bool] = mapped_column(
        nullable=False, server_default=false()
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    company: Mapped["Company"] = relationship(back_populates="users")

    __table_args__ = (
        Index("uq_users_email_lower", func.lower(email), unique=True),
        UniqueConstraint("company_id", "id", name="uq_users_company_id_id"),
        UniqueConstraint("invitation_token_digest", name="uq_users_invitation_token_digest"),
        CheckConstraint(
            "NOT is_active OR password_hash IS NOT NULL", name="ck_users_active_password"
        ),
        CheckConstraint(
            "(invitation_token_digest IS NULL AND invitation_expires_at IS NULL) OR "
            "(invitation_token_digest IS NOT NULL AND invitation_expires_at IS NOT NULL "
            "AND password_hash IS NULL AND NOT is_active)",
            name="ck_users_pending_invitation",
        ),
    )
