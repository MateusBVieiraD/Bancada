"""Create service orders."""

from alembic import op
import sqlalchemy as sa

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_unique_constraint(
        "uq_devices_company_customer_id", "devices", ["company_id", "customer_id", "id"]
    )
    op.create_table(
        "service_orders",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("company_id", sa.Uuid(), nullable=False),
        sa.Column("customer_id", sa.Uuid(), nullable=False),
        sa.Column("device_id", sa.Uuid(), nullable=False),
        sa.Column("number", sa.BigInteger(), nullable=False),
        sa.Column("reported_problem", sa.Text(), nullable=False),
        sa.Column("status", sa.String(17), server_default="OPEN", nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True),
            server_default=sa.func.now(), nullable=False,
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True),
            server_default=sa.func.now(), nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["company_id", "customer_id", "device_id"],
            ["devices.company_id", "devices.customer_id", "devices.id"],
            name="fk_service_orders_company_customer_device",
        ),
        sa.UniqueConstraint("company_id", "number", name="uq_service_orders_company_number"),
        sa.CheckConstraint("number > 0", name="ck_service_orders_positive_number"),
        sa.CheckConstraint(
            "status IN ('OPEN', 'DIAGNOSIS', 'AWAITING_APPROVAL', 'AWAITING_PARTS', "
            "'IN_PROGRESS', 'READY', 'AWAITING_PICKUP', 'DELIVERED', 'CANCELLED')",
            name="service_order_status",
        ),
    )
    op.create_index(
        "ix_service_orders_company_customer_device",
        "service_orders",
        ["company_id", "customer_id", "device_id"],
    )


def downgrade() -> None:
    op.drop_table("service_orders")
    op.drop_constraint("uq_devices_company_customer_id", "devices", type_="unique")
