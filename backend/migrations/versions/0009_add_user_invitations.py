"""Allow invited users to set their password on first access."""

import sqlalchemy as sa
from alembic import op

revision = "0009"
down_revision = "0008"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column("users", "password_hash", existing_type=sa.String(255), nullable=True)
    op.add_column("users", sa.Column("invitation_token_digest", sa.String(64)))
    op.add_column("users", sa.Column("invitation_expires_at", sa.DateTime(timezone=True)))
    op.create_unique_constraint(
        "uq_users_invitation_token_digest", "users", ["invitation_token_digest"]
    )
    op.create_check_constraint(
        "ck_users_active_password", "users", "NOT is_active OR password_hash IS NOT NULL"
    )
    op.create_check_constraint(
        "ck_users_pending_invitation",
        "users",
        "(invitation_token_digest IS NULL AND invitation_expires_at IS NULL) OR "
        "(invitation_token_digest IS NOT NULL AND invitation_expires_at IS NOT NULL "
        "AND password_hash IS NULL AND NOT is_active)",
    )


def downgrade() -> None:
    # Pending users have no password. Preserve their records with an unusable hash.
    op.execute("UPDATE users SET password_hash = '!invitation-pending' WHERE password_hash IS NULL")
    op.drop_constraint("ck_users_pending_invitation", "users", type_="check")
    op.drop_constraint("ck_users_active_password", "users", type_="check")
    op.drop_constraint("uq_users_invitation_token_digest", "users", type_="unique")
    op.drop_column("users", "invitation_expires_at")
    op.drop_column("users", "invitation_token_digest")
    op.alter_column("users", "password_hash", existing_type=sa.String(255), nullable=False)
