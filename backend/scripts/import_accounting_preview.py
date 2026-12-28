"""Idempotent import of the reviewed A_c balance preview into DesignReify.

Run only after generating accounting_import_preview.json from the A_c balance
workbook. This script never reads the GST Billing workbook. Source-row references
make repeated runs safe; identical-looking payments on different source rows
are preserved as separate transactions.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from decimal import Decimal
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

# Run from backend: python scripts/import_accounting_preview.py
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import SessionLocal
from app.models.account_holder import AccountHolder
from app.models.project import Project
from app.models.transaction import FinancialTransaction


def clean(value):
    if value is None:
        return None
    result = re.sub(r"\s+", " ", str(value)).strip()
    return result or None


def key(value):
    return (clean(value) or "").casefold()


def source_ref(sheet, row, columns, suffix=""):
    # <=120 chars, deterministic and unique per source row/field.
    return f"A_C_BALANCE|{sheet}|{row}|{columns or ''}|{suffix}"[:120]


def existing_ref(db: Session, ref: str) -> bool:
    return db.scalar(select(FinancialTransaction.id).where(
        FinancialTransaction.reference == ref
    ).limit(1)) is not None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("preview", nargs="?", default="accounting_import_preview.json")
    parser.add_argument("--dry-run", action="store_true", help="Count planned inserts without committing")
    args = parser.parse_args()
    preview_path = Path(args.preview)
    if not preview_path.is_file():
        raise SystemExit(f"Preview not found: {preview_path.resolve()}")
    data = json.loads(preview_path.read_text(encoding="utf-8"))
    policy = data.get("policy", {})
    if policy.get("accounting_source") != "A_c balance workbook only":
        raise SystemExit("Refusing import: preview source policy is missing or unexpected.")
    if policy.get("gst_billing_accessed") is not False:
        raise SystemExit("Refusing import: preview must explicitly confirm GST Billing was not accessed.")

    if SessionLocal is None:
        raise SystemExit("DATABASE_URL is not configured in backend/.env.")

    counts = {"account_holders_created": 0, "projects_created": 0,
              "transactions_created": 0, "transactions_skipped_existing": 0,
              "undated_records_left_for_review": len(data.get("undated_or_ambiguous_records", []))}
    with SessionLocal() as db:
        # Create holders dynamically from source candidates; never hardcode the list.
        holders = {key(h.name): h for h in db.scalars(select(AccountHolder)).all()}
        holder_names = sorted({clean(x.get("account_holder")) for x in data.get("candidates", [])
                               if clean(x.get("account_holder"))})
        for name in holder_names:
            if key(name) not in holders:
                holder = AccountHolder(name=name, notes="Imported from A_c balance workbook.")
                db.add(holder)
                db.flush()
                holders[key(name)] = holder
                counts["account_holders_created"] += 1

        # Create each project once. Names/client labels are normalized only for
        # whitespace; original meaningful spelling is retained.
        project_rows = data.get("expenses_data_review_rows", [])
        projects = {key(p.name): p for p in db.scalars(select(Project)).all()}
        for row in project_rows:
            name = clean(row.get("project"))
            if not name or key(name) in projects:
                continue
            budget = Decimal(row["finalised_amount_reference_only"] or "0")
            project = Project(
                name=name, project_type="Unclassified",
                client_name=clean(row.get("client")) or name,
                budget=max(budget, Decimal("0")),
                status="Planning",
                description="Imported from A_c balance workbook. Project type/status require business review.",
            )
            db.add(project)
            db.flush()
            projects[key(name)] = project
            counts["projects_created"] += 1

        def add_tx(sheet, row, columns, suffix, kind, amount, tx_date,
                   category, description, holder=None, project=None, counterparty=None):
            ref = source_ref(sheet, row, columns, suffix)
            if existing_ref(db, ref):
                counts["transactions_skipped_existing"] += 1
                return
            db.add(FinancialTransaction(
                project_id=project.id if project else None,
                account_holder_id=holder.id if holder else None,
                transaction_type=kind,
                category=(clean(category) or sheet)[:120],
                amount=Decimal(str(amount)),
                transaction_date=tx_date,
                description=clean(description) or f"Imported from {sheet}",
                reference=ref,
            ))
            counts["transactions_created"] += 1

        # Dated income, office and salary entries.
        for item in data.get("candidates", []):
            holder = holders.get(key(item.get("account_holder")))
            project = projects.get(key(item.get("counterparty"))) if item.get("transaction_type") == "income" else None
            desc = item.get("description")
            if item.get("counterparty") and item.get("transaction_type") == "income":
                desc = f"{desc or 'Client receipt'} — {clean(item['counterparty'])}"
            add_tx(
                item["source_sheet"], item["source_row"], item.get("source_columns"),
                item.get("payment_channel") or "", item["transaction_type"],
                item["amount"], item["transaction_date"], item["source_sheet"],
                desc, holder, project, item.get("counterparty"),
            )

        # Project installment and expense records are imported as their own
        # source transactions. They remain unassigned to a proprietor because
        # the workbook does not identify which holder's stream they belong to.
        for row in project_rows:
            project = projects.get(key(row.get("project")))
            if project is None:
                continue
            for entry in row.get("installment_candidates", []):
                if not entry.get("amount") or not entry.get("date"):
                    continue
                add_tx(
                    "Expenses data", row["source_row"], entry.get("source_columns"),
                    "project-installment", "income", entry["amount"], entry["date"],
                    "Project receipt", f"Project installment — {project.name}; mode: {clean(entry.get('mode')) or 'Not specified'}",
                    None, project, row.get("client"),
                )
            for entry in row.get("expense_candidates", []):
                if not entry.get("amount") or not entry.get("date"):
                    continue
                details = " — ".join(x for x in (
                    clean(entry.get("service")), clean(entry.get("description")),
                    clean(entry.get("comments")),
                ) if x)
                payee = clean(entry.get("recipient"))
                description = f"{details} | Paid to: {payee}" if payee else details
                add_tx(
                    "Expenses data", row["source_row"], entry.get("source_columns"),
                    "project-expense", "expense", entry["amount"], entry["date"],
                    "Project expense", description, None, project, payee,
                )

        if args.dry_run:
            db.rollback()
            print("DRY RUN — database changes rolled back.")
        else:
            db.commit()
            print("Import committed.")
    print(json.dumps(counts, indent=2))
    print("Repeated payments on distinct source rows are retained. Undated records remain in the preview for review.")


if __name__ == "__main__":
    main()
