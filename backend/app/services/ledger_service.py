from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.account_holder import AccountHolder
from app.models.user import User, UserRole


def ensure_company_ledger(db: Session) -> AccountHolder:
    ledger = db.scalar(
        select(AccountHolder).where(AccountHolder.ledger_type == "COMPANY")
    )
    if ledger:
        return ledger

    # Upgrade an existing Company row rather than creating a duplicate.
    ledger = db.scalar(
        select(AccountHolder).where(AccountHolder.name.ilike("company"))
    )
    if ledger:
        ledger.ledger_type = "COMPANY"
        ledger.user_id = None
        ledger.is_active = True
    else:
        ledger = AccountHolder(
            name="Company",
            notes="Business-level income and expenses not attributed to a proprietor.",
            ledger_type="COMPANY",
            is_active=True,
        )
        db.add(ledger)
    db.flush()
    return ledger


def ensure_proprietor_ledger(db: Session, user: User) -> AccountHolder | None:
    if user.role != UserRole.SUPER_ADMIN:
        return None

    ledger = db.scalar(
        select(AccountHolder).where(AccountHolder.user_id == user.id)
    )
    if ledger:
        ledger.name = f"{user.full_name} ({user.email})"
        ledger.ledger_type = "PROPRIETOR"
        ledger.is_active = user.is_active
        return ledger

    # Email is included to keep ledger names unique even if two proprietors
    # happen to share the same display name.
    ledger = AccountHolder(
        name=f"{user.full_name} ({user.email})",
        notes="Automatically managed proprietor ledger.",
        ledger_type="PROPRIETOR",
        user_id=user.id,
        is_active=user.is_active,
    )
    db.add(ledger)
    db.flush()
    return ledger
