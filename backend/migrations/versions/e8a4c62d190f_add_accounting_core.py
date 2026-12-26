"""add account holders and financial transactions

Revision ID: e8a4c62d190f
Revises: d71e8b42c901
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "e8a4c62d190f"
down_revision: Union[str, Sequence[str], None] = "d71e8b42c901"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table("account_holders",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("name"))
    op.create_index("ix_account_holders_name", "account_holders", ["name"], unique=True)
    op.create_table("financial_transactions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=True),
        sa.Column("account_holder_id", sa.Uuid(), nullable=True),
        sa.Column("transaction_type", sa.String(length=12), nullable=False),
        sa.Column("category", sa.String(length=120), nullable=False),
        sa.Column("amount", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("transaction_date", sa.Date(), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("reference", sa.String(length=120), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["account_holder_id"], ["account_holders.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"))
    op.create_index("ix_financial_transactions_project_id", "financial_transactions", ["project_id"])
    op.create_index("ix_financial_transactions_account_holder_id", "financial_transactions", ["account_holder_id"])
    op.create_index("ix_financial_transactions_transaction_type", "financial_transactions", ["transaction_type"])
    op.create_index("ix_financial_transactions_transaction_date", "financial_transactions", ["transaction_date"])


def downgrade() -> None:
    op.drop_table("financial_transactions")
    op.drop_index("ix_account_holders_name", table_name="account_holders")
    op.drop_table("account_holders")
