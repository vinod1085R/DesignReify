"""add billing document register

Revision ID: f6a1c8d93b20
Revises: e8a4c62d190f
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "f6a1c8d93b20"
down_revision: Union[str, Sequence[str], None] = "e8a4c62d190f"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

def upgrade() -> None:
    op.create_table("billing_documents",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("document_type", sa.String(30), nullable=False),
        sa.Column("document_number", sa.String(40), nullable=False),
        sa.Column("client_name", sa.String(180), nullable=False),
        sa.Column("client_email", sa.String(255), nullable=True),
        sa.Column("client_address", sa.Text(), nullable=True),
        sa.Column("project_id", sa.Uuid(), nullable=True),
        sa.Column("issue_date", sa.Date(), nullable=False),
        sa.Column("due_date", sa.Date(), nullable=True),
        sa.Column("subtotal", sa.Numeric(14,2), nullable=False),
        sa.Column("tax_rate", sa.Numeric(5,2), nullable=False),
        sa.Column("tax_amount", sa.Numeric(14,2), nullable=False),
        sa.Column("total_amount", sa.Numeric(14,2), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("document_number"))
    op.create_index("ix_billing_documents_document_type", "billing_documents", ["document_type"])
    op.create_index("ix_billing_documents_document_number", "billing_documents", ["document_number"])
    op.create_index("ix_billing_documents_project_id", "billing_documents", ["project_id"])
    op.create_index("ix_billing_documents_status", "billing_documents", ["status"])

def downgrade() -> None:
    op.drop_table("billing_documents")
