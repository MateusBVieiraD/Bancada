from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import DateTime, ForeignKeyConstraint, Index, Text, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from bancada.database.base import Base


class Diagnostic(Base):
    __tablename__ = "diagnostics"
    __table_args__ = (
        ForeignKeyConstraint(
            ["company_id", "service_order_id"],
            ["service_orders.company_id", "service_orders.id"],
            name="fk_diagnostics_company_order",
        ),
        ForeignKeyConstraint(
            ["company_id", "author_id"],
            ["users.company_id", "users.id"],
            name="fk_diagnostics_company_author",
        ),
        Index("ix_diagnostics_order", "company_id", "service_order_id", "created_at"),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    company_id: Mapped[UUID] = mapped_column(Uuid)
    service_order_id: Mapped[UUID] = mapped_column(Uuid)
    author_id: Mapped[UUID] = mapped_column(Uuid)
    description: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
