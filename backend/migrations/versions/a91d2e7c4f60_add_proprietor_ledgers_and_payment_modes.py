"""Add proprietor ledgers, payment modes, and project assignments.

Revision ID: a91d2e7c4f60
Revises: b7e2c4a91d60
"""
from typing import Sequence, Union
import uuid
from datetime import datetime, timezone

from alembic import op
import sqlalchemy as sa

revision: str = "a91d2e7c4f60"
down_revision: Union[str, Sequence[str], None] = "b7e2c4a91d60"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Account-holder ownership and ledger classification.
    op.add_column(
        "account_holders",
        sa.Column("ledger_type", sa.String(length=20), nullable=False, server_default="LEGACY"),
    )
    op.add_column(
        "account_holders",
        sa.Column("user_id", sa.Uuid(), nullable=True),
    )
    op.create_foreign_key(
        "fk_account_holders_user_id_users",
        "account_holders",
        "users",
        ["user_id"],
        ["id"],
        ondelete="RESTRICT",
    )
    op.alter_column(
        "account_holders",
        "name",
        existing_type=sa.String(length=160),
        type_=sa.String(length=255),
        existing_nullable=False,
    )
    op.create_index(
        "uq_account_holders_user_id",
        "account_holders",
        ["user_id"],
        unique=True,
        postgresql_where=sa.text("user_id IS NOT NULL"),
    )

    # Explicit cash/online payment classification. Preserve legacy values.
    op.add_column("financial_transactions", sa.Column("payment_mode", sa.String(length=12), nullable=True))
    op.add_column("financial_transactions", sa.Column("payment_method", sa.String(length=24), nullable=True))
    op.execute("""
        UPDATE financial_transactions
        SET payment_mode = CASE
            WHEN lower(coalesce(reference, '')) = 'cash' THEN 'cash'
            ELSE 'online'
        END
        WHERE payment_mode IS NULL
    """)
    op.execute("""
        UPDATE financial_transactions
        SET payment_method = CASE
            WHEN payment_mode = 'cash' THEN 'cash'
            ELSE 'bank_transfer'
        END
        WHERE payment_method IS NULL
    """)
    op.alter_column(
        "financial_transactions", "payment_mode",
        existing_type=sa.String(length=12),
        nullable=False,
        server_default="cash",
    )
    op.alter_column(
        "financial_transactions", "payment_method",
        existing_type=sa.String(length=24),
        nullable=False,
        server_default="cash",
    )
    op.create_check_constraint(
        "ck_financial_transactions_payment_mode",
        "financial_transactions",
        "payment_mode IN ('cash', 'online')",
    )
    op.create_check_constraint(
        "ck_financial_transactions_payment_method",
        "financial_transactions",
        "(payment_mode = 'cash' AND payment_method = 'cash') OR "
        "(payment_mode = 'online' AND payment_method IN ('bank_transfer', 'upi', 'neft'))",
    )

    # Project-to-proprietor assignments.
    op.create_table(
        "project_proprietors",
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("project_id", "user_id"),
    )
    op.create_index("ix_project_proprietors_user_id", "project_proprietors", ["user_id"])

    # Ensure a company-wide ledger exists without duplicating an existing one.
    connection = op.get_bind()
    connection.execute(sa.text("""
        UPDATE account_holders
        SET ledger_type = 'COMPANY', user_id = NULL, is_active = TRUE
        WHERE lower(name) = 'company'
    """))
    company_exists = connection.execute(
        sa.text("SELECT 1 FROM account_holders WHERE ledger_type = 'COMPANY' LIMIT 1")
    ).first()
    if not company_exists:
        connection.execute(
            sa.text("""
                INSERT INTO account_holders
                    (id, name, notes, is_active, ledger_type, created_at, updated_at)
                VALUES
                    (:id, 'Company',
                     'Business-level income and expenses not attributed to a proprietor.',
                     TRUE, 'COMPANY', :created_at, :updated_at)
            """),
            {
                "id": uuid.uuid4(),
                "created_at": datetime.now(timezone.utc),
                "updated_at": datetime.now(timezone.utc),
            },
        )


def downgrade() -> None:
    op.drop_index("ix_project_proprietors_user_id", table_name="project_proprietors")
    op.drop_table("project_proprietors")
    op.drop_constraint(
        "ck_financial_transactions_payment_method",
        "financial_transactions",
        type_="check",
    )
    op.drop_constraint(
        "ck_financial_transactions_payment_mode",
        "financial_transactions",
        type_="check",
    )
    op.drop_column("financial_transactions", "payment_method")
    op.drop_column("financial_transactions", "payment_mode")
    op.drop_index("uq_account_holders_user_id", table_name="account_holders")
    op.drop_constraint(
        "fk_account_holders_user_id_users",
        "account_holders",
        type_="foreignkey",
    )
    op.drop_column("account_holders", "user_id")
    op.drop_column("account_holders", "ledger_type")
    op.alter_column(
        "account_holders",
        "name",
        existing_type=sa.String(length=255),
        type_=sa.String(length=160),
        existing_nullable=False,
    )
