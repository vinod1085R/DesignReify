"""embed client data in projects and retire clients module

Revision ID: d71e8b42c901
Revises: c9b2377b63c0
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "d71e8b42c901"
down_revision: Union[str, Sequence[str], None] = "c9b2377b63c0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("projects", sa.Column("client_name", sa.String(length=180), nullable=True))
    op.add_column("projects", sa.Column("client_phone", sa.String(length=30), nullable=True))
    op.add_column("projects", sa.Column("client_email", sa.String(length=255), nullable=True))
    op.add_column("projects", sa.Column("client_address", sa.Text(), nullable=True))
    op.create_index("ix_projects_client_name", "projects", ["client_name"], unique=False)
    op.drop_index("ix_projects_client_id", table_name="projects")
    op.drop_constraint("projects_client_id_fkey", "projects", type_="foreignkey")
    op.drop_column("projects", "client_id")
    op.drop_index("ix_clients_name", table_name="clients")
    op.drop_index("ix_clients_phone", table_name="clients")
    op.drop_index("ix_clients_email", table_name="clients")
    op.drop_table("clients")


def downgrade() -> None:
    op.create_table("clients",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=180), nullable=False),
        sa.Column("phone", sa.String(length=30), nullable=True),
        sa.Column("email", sa.String(length=255), nullable=True),
        sa.Column("address", sa.Text(), nullable=True),
        sa.Column("client_type", sa.String(length=40), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"))
    op.create_index("ix_clients_name", "clients", ["name"], unique=False)
    op.create_index("ix_clients_phone", "clients", ["phone"], unique=False)
    op.create_index("ix_clients_email", "clients", ["email"], unique=False)
    op.add_column("projects", sa.Column("client_id", sa.Uuid(), nullable=True))
    op.create_index("ix_projects_client_id", "projects", ["client_id"], unique=False)
    op.create_foreign_key("projects_client_id_fkey", "projects", "clients", ["client_id"], ["id"], ondelete="RESTRICT")
    op.drop_index("ix_projects_client_name", table_name="projects")
    op.drop_column("projects", "client_address")
    op.drop_column("projects", "client_email")
    op.drop_column("projects", "client_phone")
    op.drop_column("projects", "client_name")
