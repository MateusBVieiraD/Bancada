"""Require a contact email for each company."""

import sqlalchemy as sa
from alembic import op

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        UPDATE companies
        SET email = (
            SELECT users.email
            FROM users
            WHERE users.company_id = companies.id AND users.role = 'admin'
            ORDER BY users.is_active DESC, users.created_at, users.id
            LIMIT 1
        )
        WHERE companies.email IS NULL
        """
    )
    op.execute(
        """
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM companies WHERE email IS NULL) THEN
                RAISE EXCEPTION
                    'Preencha companies.email nas empresas sem administrador antes de aplicar a revisão 0008.';
            END IF;
        END;
        $$
        """
    )
    op.alter_column("companies", "email", existing_type=sa.String(254), nullable=False)


def downgrade() -> None:
    op.alter_column("companies", "email", existing_type=sa.String(254), nullable=True)
