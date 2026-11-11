from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import BigInteger, CheckConstraint, DateTime, ForeignKeyConstraint, Index, String, UniqueConstraint, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from bancada.database.base import Base


class Attachment(Base):
    __tablename__ = "attachments"
    __table_args__ = (
        ForeignKeyConstraint(
            ["company_id", "service_order_id"],
            ["service_orders.company_id", "service_orders.id"],
            name="fk_attachments_company_order",
        ),
        ForeignKeyConstraint(
            ["company_id", "uploaded_by_id"],
            ["users.company_id", "users.id"],
            name="fk_attachments_company_uploader",
        ),
        UniqueConstraint("storage_key", name="uq_attachments_storage_key"),
        CheckConstraint("size_bytes > 0", name="ck_attachments_positive_size"),
        Index("ix_attachments_order", "company_id", "service_order_id", "created_at"),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    company_id: Mapped[UUID] = mapped_column(Uuid)
    service_order_id: Mapped[UUID] = mapped_column(Uuid)
    uploaded_by_id: Mapped[UUID] = mapped_column(Uuid)
    storage_key: Mapped[str] = mapped_column(String(512))
    filename: Mapped[str] = mapped_column(String(255))
    content_type: Mapped[str] = mapped_column(String(127))
    size_bytes: Mapped[int] = mapped_column(BigInteger)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
