"""add email verification system

Revision ID: 3c1be90757fb
Revises: c1411bf0c722
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# Revision identifiers
revision: str = "3c1be90757fb"
down_revision: Union[str, Sequence[str], None] = "c1411bf0c722"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade database schema."""

    # Add email verification status to registration requests.
    # Existing requests will receive False.
    op.add_column(
        "registration_requests",
        sa.Column(
            "email_verified",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),
    )

    # Create email verification token table.
    op.create_table(
        "email_verification_tokens",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=True),
        sa.Column("registration_request_id", sa.Uuid(), nullable=True),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("consumed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),

        sa.CheckConstraint(
            "(user_id IS NOT NULL) <> (registration_request_id IS NOT NULL)",
            name="ck_email_verification_single_owner",
        ),

        sa.ForeignKeyConstraint(
            ["registration_request_id"],
            ["registration_requests.id"],
            ondelete="CASCADE",
        ),

        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            ondelete="CASCADE",
        ),

        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("token_hash"),
    )

    # Create indexes.
    op.create_index(
        "ix_email_verification_tokens_registration_request_id",
        "email_verification_tokens",
        ["registration_request_id"],
        unique=False,
    )

    op.create_index(
        "ix_email_verification_tokens_user_id",
        "email_verification_tokens",
        ["user_id"],
        unique=False,
    )


def downgrade() -> None:
    """Revert database schema."""

    op.drop_index(
        "ix_email_verification_tokens_user_id",
        table_name="email_verification_tokens",
    )

    op.drop_index(
        "ix_email_verification_tokens_registration_request_id",
        table_name="email_verification_tokens",
    )

    op.drop_table("email_verification_tokens")

    op.drop_column(
        "registration_requests",
        "email_verified",
    )