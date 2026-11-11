"""Add an optional contact email to companies."""

import sqlalchemy as sa
from alembic import op

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("companies", sa.Column("email", sa.String(254), nullable=True))


def downgrade() -> None:
    op.drop_column("companies", "email")
