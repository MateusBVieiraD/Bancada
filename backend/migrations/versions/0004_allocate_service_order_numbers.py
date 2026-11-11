"""Allocate service order numbers atomically per company."""

import sqlalchemy as sa
from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Keep existing writers out until the counter and trigger are both ready.
    op.execute("LOCK TABLE service_orders IN SHARE ROW EXCLUSIVE MODE")
    op.add_column(
        "companies",
        sa.Column(
            "last_service_order_number", sa.BigInteger(),
            server_default=sa.text("0"), nullable=False,
        ),
    )
    op.execute(
        """
        UPDATE companies
        SET last_service_order_number = existing.last_number
        FROM (
            SELECT company_id, MAX(number) AS last_number
            FROM service_orders
            GROUP BY company_id
        ) AS existing
        WHERE companies.id = existing.company_id
        """
    )
    op.execute(
        """
        CREATE FUNCTION allocate_service_order_number() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
            IF NEW.number IS NULL THEN
                UPDATE companies
                SET last_service_order_number = last_service_order_number + 1
                WHERE id = NEW.company_id
                RETURNING last_service_order_number INTO NEW.number;

                IF NOT FOUND THEN
                    RAISE foreign_key_violation USING
                        MESSAGE = 'A empresa da ordem de serviço não existe.';
                END IF;
            ELSE
                UPDATE companies
                SET last_service_order_number = NEW.number
                WHERE id = NEW.company_id
                  AND last_service_order_number < NEW.number;
            END IF;
            RETURN NEW;
        EXCEPTION WHEN numeric_value_out_of_range THEN
            RAISE numeric_value_out_of_range USING
                MESSAGE = 'A numeração automática chegou ao limite. Informe um número de OS disponível manualmente.';
        END;
        $$
        """
    )
    op.execute(
        """
        CREATE TRIGGER assign_service_order_number
        BEFORE INSERT ON service_orders
        FOR EACH ROW EXECUTE FUNCTION allocate_service_order_number()
        """
    )


def downgrade() -> None:
    op.execute("DROP TRIGGER assign_service_order_number ON service_orders")
    op.execute("DROP FUNCTION allocate_service_order_number()")
    op.drop_column("companies", "last_service_order_number")
