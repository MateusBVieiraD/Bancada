from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import CheckConstraint, DateTime, Enum, ForeignKeyConstraint, Index, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from bancada.database.base import Base
from bancada.models.service_orders import ServiceOrderStatus


class ServiceOrderHistory(Base):
    __tablename__ = "service_order_history"
    __table_args__ = (
        ForeignKeyConstraint(
            ["company_id", "service_order_id"],
            ["service_orders.company_id", "service_orders.id"],
            name="fk_order_history_company_order",
        ),
        ForeignKeyConstraint(
            ["company_id", "changed_by_user_id"],
            ["users.company_id", "users.id"],
            name="fk_order_history_company_user",
        ),
        CheckConstraint(
            "(previous_status IS NULL AND new_status = 'OPEN') OR "
            "(previous_status IS NOT NULL AND previous_status <> new_status)",
            name="ck_order_history_status_change",
        ),
        Index("ix_order_history_timeline", "company_id", "service_order_id", "created_at"),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    company_id: Mapped[UUID] = mapped_column(Uuid)
    service_order_id: Mapped[UUID] = mapped_column(Uuid)
    changed_by_user_id: Mapped[UUID | None] = mapped_column(Uuid)
    previous_status: Mapped[ServiceOrderStatus | None] = mapped_column(
        Enum(
            ServiceOrderStatus,
            name="ck_order_history_previous_status",
            native_enum=False,
            create_constraint=True,
            validate_strings=True,
        )
    )
    new_status: Mapped[ServiceOrderStatus] = mapped_column(
        Enum(
            ServiceOrderStatus,
            name="ck_order_history_new_status",
            native_enum=False,
            create_constraint=True,
            validate_strings=True,
        )
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
