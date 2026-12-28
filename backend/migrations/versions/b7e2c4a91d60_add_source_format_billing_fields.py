"""add source-format billing fields

Revision ID: b7e2c4a91d60
Revises: f6a1c8d93b20
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "b7e2c4a91d60"
down_revision: Union[str, Sequence[str], None] = "f6a1c8d93b20"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

def upgrade() -> None:
    op.add_column("billing_documents", sa.Column("client_phone", sa.String(40), nullable=True))
    op.add_column("billing_documents", sa.Column("client_gstin", sa.String(30), nullable=True))
    op.add_column("billing_documents", sa.Column("line_items", sa.JSON(), nullable=False, server_default="[]"))
    op.add_column("billing_documents", sa.Column("cgst_amount", sa.Numeric(14,2), nullable=False, server_default="0"))
    op.add_column("billing_documents", sa.Column("sgst_amount", sa.Numeric(14,2), nullable=False, server_default="0"))
    op.add_column("billing_documents", sa.Column("igst_amount", sa.Numeric(14,2), nullable=False, server_default="0"))

def downgrade() -> None:
    op.drop_column("billing_documents", "igst_amount")
    op.drop_column("billing_documents", "sgst_amount")
    op.drop_column("billing_documents", "cgst_amount")
    op.drop_column("billing_documents", "line_items")
    op.drop_column("billing_documents", "client_gstin")
    op.drop_column("billing_documents", "client_phone")
