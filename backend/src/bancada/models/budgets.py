from datetime import datetime
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import (
    CheckConstraint, DateTime, ForeignKeyConstraint, Index, Numeric, String, Text,
    UniqueConstraint, Uuid, func,
)
from sqlalchemy.orm import Mapped, mapped_column

from bancada.database.base import Base


class Budget(Base):
    __tablename__ = "budgets"
    __table_args__ = (
        ForeignKeyConstraint(
            ["company_id", "service_order_id"],
            ["service_orders.company_id", "service_orders.id"],
            name="fk_budgets_company_order",
        ),
        UniqueConstraint("company_id", "service_order_id", name="uq_budgets_company_order"),
        UniqueConstraint("company_id", "id", name="uq_budgets_company_id"),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    company_id: Mapped[UUID] = mapped_column(Uuid)
    service_order_id: Mapped[UUID] = mapped_column(Uuid)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class BudgetVersion(Base):
    __tablename__ = "budget_versions"
    __table_args__ = (
        ForeignKeyConstraint(
            ["company_id", "budget_id"], ["budgets.company_id", "budgets.id"],
            name="fk_budget_versions_company_budget",
        ),
        ForeignKeyConstraint(
            ["company_id", "author_id"], ["users.company_id", "users.id"],
            name="fk_budget_versions_company_author",
        ),
        UniqueConstraint("company_id", "budget_id", "number", name="uq_budget_versions_number"),
        UniqueConstraint("company_id", "id", name="uq_budget_versions_company_id"),
        CheckConstraint("number > 0", name="ck_budget_versions_positive_number"),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    company_id: Mapped[UUID] = mapped_column(Uuid)
    budget_id: Mapped[UUID] = mapped_column(Uuid)
    author_id: Mapped[UUID] = mapped_column(Uuid)
    number: Mapped[int]
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class BudgetItem(Base):
    __tablename__ = "budget_items"
    __table_args__ = (
        ForeignKeyConstraint(
            ["company_id", "budget_version_id"],
            ["budget_versions.company_id", "budget_versions.id"],
            name="fk_budget_items_company_version",
        ),
        UniqueConstraint("company_id", "budget_version_id", "position", name="uq_budget_items_position"),
        CheckConstraint("position > 0", name="ck_budget_items_positive_position"),
        CheckConstraint("quantity > 0", name="ck_budget_items_positive_quantity"),
        CheckConstraint("unit_price >= 0 AND unit_price <= 9999999999.99", name="ck_budget_items_unit_price"),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    company_id: Mapped[UUID] = mapped_column(Uuid)
    budget_version_id: Mapped[UUID] = mapped_column(Uuid)
    position: Mapped[int]
    description: Mapped[str] = mapped_column(String(255))
    quantity: Mapped[int]
    unit_price: Mapped[Decimal] = mapped_column(Numeric(12, 2))


class BudgetApproval(Base):
    __tablename__ = "budget_approvals"
    __table_args__ = (
        ForeignKeyConstraint(
            ["company_id", "budget_version_id"],
            ["budget_versions.company_id", "budget_versions.id"],
            name="fk_budget_approvals_company_version",
        ),
        UniqueConstraint("token_digest", name="uq_budget_approvals_token_digest"),
        Index("ix_budget_approvals_version", "company_id", "budget_version_id"),
        CheckConstraint(
            "(decision IS NULL AND decided_at IS NULL) OR "
            "(decision IS NOT NULL AND decision IN ('approved', 'rejected') AND decided_at IS NOT NULL)",
            name="ck_budget_approvals_decision",
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    company_id: Mapped[UUID] = mapped_column(Uuid)
    budget_version_id: Mapped[UUID] = mapped_column(Uuid)
    token_digest: Mapped[str] = mapped_column(String(64))
    decision: Mapped[str | None] = mapped_column(String(8))
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Reissued links can coexist, but a version can receive only one decision.
    __table_args__ += (
        Index(
            "uq_budget_approvals_decided_version",
            "company_id",
            "budget_version_id",
            unique=True,
            postgresql_where=decided_at.is_not(None),
            sqlite_where=decided_at.is_not(None),
        ),
    )
