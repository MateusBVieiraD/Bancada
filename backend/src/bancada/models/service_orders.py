from datetime import datetime
from enum import StrEnum
from uuid import UUID, uuid4

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    Enum,
    FetchedValue,
    ForeignKeyConstraint,
    Index,
    Text,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from bancada.database.base import Base


class ServiceOrderStatus(StrEnum):
    OPEN = "OPEN"
    DIAGNOSIS = "DIAGNOSIS"
    AWAITING_APPROVAL = "AWAITING_APPROVAL"
    AWAITING_PARTS = "AWAITING_PARTS"
    IN_PROGRESS = "IN_PROGRESS"
    READY = "READY"
    AWAITING_PICKUP = "AWAITING_PICKUP"
    DELIVERED = "DELIVERED"
    CANCELLED = "CANCELLED"


class ServiceOrder(Base):
    __tablename__ = "service_orders"
    __table_args__ = (
        ForeignKeyConstraint(
            ["company_id", "customer_id", "device_id"],
            ["devices.company_id", "devices.customer_id", "devices.id"],
            name="fk_service_orders_company_customer_device",
        ),
        UniqueConstraint("company_id", "number", name="uq_service_orders_company_number"),
        UniqueConstraint("company_id", "id", name="uq_service_orders_company_id_id"),
        CheckConstraint("number > 0", name="ck_service_orders_positive_number"),
        Index("ix_service_orders_company_customer_device", "company_id", "customer_id", "device_id"),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    company_id: Mapped[UUID] = mapped_column(Uuid)
    customer_id: Mapped[UUID] = mapped_column(Uuid)
    device_id: Mapped[UUID] = mapped_column(Uuid)
    number: Mapped[int] = mapped_column(BigInteger, server_default=FetchedValue())
    reported_problem: Mapped[str] = mapped_column(Text)
    status: Mapped[ServiceOrderStatus] = mapped_column(
        Enum(
            ServiceOrderStatus,
            name="service_order_status",
            native_enum=False,
            create_constraint=True,
            validate_strings=True,
        ),
        server_default=ServiceOrderStatus.OPEN.value,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
