"""Create the service order status history."""

import sqlalchemy as sa
from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None

STATUS_VALUES = (
    "'OPEN', 'DIAGNOSIS', 'AWAITING_APPROVAL', 'AWAITING_PARTS', "
    "'IN_PROGRESS', 'READY', 'AWAITING_PICKUP', 'DELIVERED', 'CANCELLED'"
)


def upgrade() -> None:
    op.create_unique_constraint("uq_users_company_id_id", "users", ["company_id", "id"])
    op.create_unique_constraint(
        "uq_service_orders_company_id_id", "service_orders", ["company_id", "id"]
    )
    op.create_table(
        "service_order_history",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("company_id", sa.Uuid(), nullable=False),
        sa.Column("service_order_id", sa.Uuid(), nullable=False),
        sa.Column("changed_by_user_id", sa.Uuid()),
        sa.Column("previous_status", sa.String(17)),
        sa.Column("new_status", sa.String(17), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True),
            server_default=sa.func.now(), nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["company_id", "service_order_id"],
            ["service_orders.company_id", "service_orders.id"],
            name="fk_order_history_company_order",
        ),
        sa.ForeignKeyConstraint(
            ["company_id", "changed_by_user_id"],
            ["users.company_id", "users.id"],
            name="fk_order_history_company_user",
        ),
        sa.CheckConstraint(
            f"previous_status IN ({STATUS_VALUES})", name="ck_order_history_previous_status"
        ),
        sa.CheckConstraint(
            f"new_status IN ({STATUS_VALUES})", name="ck_order_history_new_status"
        ),
        sa.CheckConstraint(
            "(previous_status IS NULL AND new_status = 'OPEN') OR "
            "(previous_status IS NOT NULL AND previous_status <> new_status)",
            name="ck_order_history_status_change",
        ),
    )
    op.create_index(
        "ix_order_history_timeline",
        "service_order_history",
        ["company_id", "service_order_id", "created_at"],
    )


def downgrade() -> None:
    op.drop_table("service_order_history")
    op.drop_constraint("uq_service_orders_company_id_id", "service_orders", type_="unique")
    op.drop_constraint("uq_users_company_id_id", "users", type_="unique")
