import uuid
from datetime import date, datetime, timezone
from decimal import Decimal

from sqlalchemy import CheckConstraint, Date, DateTime, ForeignKey, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class FinancialTransaction(Base):
    __tablename__ = "financial_transactions"
    __table_args__ = (
        CheckConstraint("payment_mode IN ('cash', 'online')", name="ck_financial_transactions_payment_mode"),
        CheckConstraint(
            "(payment_mode = 'cash' AND payment_method = 'cash') OR "
            "(payment_mode = 'online' AND payment_method IN ('bank_transfer', 'upi', 'neft'))",
            name="ck_financial_transactions_payment_method",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("projects.id", ondelete="SET NULL"), nullable=True, index=True)
    account_holder_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("account_holders.id", ondelete="RESTRICT"), nullable=True, index=True)
    transaction_type: Mapped[str] = mapped_column(String(12), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(120), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    transaction_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    payment_mode: Mapped[str] = mapped_column(String(12), nullable=False, default="cash")
    payment_method: Mapped[str] = mapped_column(String(24), nullable=False, default="cash")
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    reference: Mapped[str | None] = mapped_column(String(120), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
