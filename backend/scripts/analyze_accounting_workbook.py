"""Build a read-only, transaction-level preview from the A_c balance workbook.

No database connection is opened and no records are imported. GST Billing is
never opened. Ambiguous/undated rows are retained in review queues rather than
silently converted into transactions.
"""
from __future__ import annotations

import argparse
import json
from collections import defaultdict
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

from openpyxl import load_workbook


def val(ws, row: int, col: int) -> Any:
    return ws.cell(row, col).value


def text(value: Any) -> str | None:
    if value is None:
        return None
    result = str(value).strip()
    return result or None


def number(value: Any) -> Decimal | None:
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, str):
        value = value.replace(",", "").replace("₹", "").strip()
        if not value:
            return None
    try:
        amount = Decimal(str(value))
    except (InvalidOperation, ValueError):
        return None
    return amount if amount.is_finite() else None


def iso_date(value: Any) -> str | None:
    if isinstance(value, (datetime, date)):
        return value.date().isoformat() if isinstance(value, datetime) else value.isoformat()
    if isinstance(value, str):
        raw = value.strip()
        for fmt in ("%d/%m/%Y", "%d-%m-%Y", "%Y-%m-%d", "%d.%m.%Y"):
            try:
                return datetime.strptime(raw, fmt).date().isoformat()
            except ValueError:
                pass
    return None


def record(sheet: str, row: int, holder: str, kind: str, amount: Decimal,
           tx_date: str | None, description: str | None, channel: str | None,
           counterparty: str | None = None, columns: str | None = None) -> dict[str, Any]:
    return {
        "source_sheet": sheet, "source_row": row, "source_columns": columns,
        "account_holder": holder, "transaction_type": kind,
        "amount": str(amount), "transaction_date": tx_date,
        "description": description, "payment_channel": channel,
        "counterparty": counterparty,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("workbook", type=Path, help="Path to A_c balance .xlsx")
    parser.add_argument("--output", type=Path, default=Path("accounting_import_preview.json"))
    args = parser.parse_args()
    if not args.workbook.is_file():
        raise SystemExit(f"Workbook not found: {args.workbook}")

    wb = load_workbook(args.workbook, data_only=True, read_only=False)
    names = {s.title.strip().casefold(): s for s in wb.worksheets}
    required = {"income", "office", "salary", "expenses data"}
    missing = required - names.keys()
    if missing:
        raise SystemExit("Missing expected A_c balance sheets: " + ", ".join(sorted(missing)))

    candidates: list[dict[str, Any]] = []
    review: list[dict[str, Any]] = []
    raw_project_rows: list[dict[str, Any]] = []

    # Income: three amount/date pairs per account-holder block. Summary totals
    # and rows without a valid amount/date are not treated as transactions.
    ws = names["income"]
    income_blocks = [
        ("Irfan", 2, [(3, 4, "Current account"), (5, 6, "Cash"), (7, 8, "Personal account")]),
        ("Sandeep", 11, [(13, 14, "Personal account"), (15, 16, "Cash"), (17, 18, "Personal account")]),
    ]
    for row in range(4, ws.max_row + 1):
        for holder, client_col, pairs in income_blocks:
            client = text(val(ws, row, client_col))
            if not client or "total" in client.casefold():
                continue
            for amount_col, date_col, channel in pairs:
                amount = number(val(ws, row, amount_col))
                raw_date = val(ws, row, date_col)
                if amount is None or amount <= 0:
                    continue
                tx_date = iso_date(raw_date)
                if tx_date:
                    candidates.append(record("Income", row, holder, "income", amount,
                                             tx_date, "Client receipt", channel, client,
                                             f"{ws.cell(row, amount_col).coordinate}:{ws.cell(row, date_col).coordinate}"))
                else:
                    review.append({
                        "source_sheet": "Income", "source_row": row, "account_holder": holder,
                        "amount": str(amount), "description": "Client receipt",
                        "counterparty": client, "reason": "Missing or unrecognized transaction date",
                        "source_columns": f"{ws.cell(row, amount_col).coordinate}:{ws.cell(row, date_col).coordinate}",
                    })

    # Office: separate online and cash amounts in each account-holder block.
    ws = names["office"]
    office_blocks = [
        ("Irfan", 1, 2, 3, 4, 5, 6, 7),
        ("Sandeep", 11, 12, 13, 14, 15, 16, 17),
    ]
    for row in range(3, ws.max_row + 1):
        for holder, desc_col, type_col, freq_col, online_col, cash_col, date_col, mode_col in office_blocks:
            description = text(val(ws, row, desc_col))
            category = text(val(ws, row, type_col))
            frequency = text(val(ws, row, freq_col))
            if not description or description.casefold() in {"total", "sub total", "subtotal"}:
                continue
            raw_date = val(ws, row, date_col)
            tx_date = iso_date(raw_date)
            for amount_col, channel in ((online_col, "Online"), (cash_col, "Cash")):
                amount = number(val(ws, row, amount_col))
                if amount is None or amount <= 0:
                    continue
                mode = text(val(ws, row, mode_col)) or channel
                detail = " | ".join(x for x in (category, frequency) if x)
                if tx_date:
                    candidates.append(record("Office", row, holder, "expense", amount,
                                             tx_date, " - ".join(x for x in (description, detail) if x),
                                             mode, None,
                                             f"{ws.cell(row, amount_col).coordinate}:{ws.cell(row, date_col).coordinate}"))
                else:
                    review.append({
                        "source_sheet": "Office", "source_row": row, "account_holder": holder,
                        "amount": str(amount), "description": description,
                        "reason": "Missing or unrecognized transaction date",
                        "source_columns": f"{ws.cell(row, amount_col).coordinate}:{ws.cell(row, date_col).coordinate}",
                    })

    # Salary: two holder sections, each with income and expense amount/date pairs.
    ws = names["salary"]
    salary_blocks = [
        ("Irfan", [(2, 4, "income"), (5, 7, "expense")]),
        ("Sandeep", [(9, 11, "income"), (12, 14, "expense")]),
    ]
    for row in range(4, ws.max_row + 1):
        for holder, pairs in salary_blocks:
            for amount_col, date_col, kind in pairs:
                amount = number(val(ws, row, amount_col))
                if amount is None or amount <= 0:
                    continue
                tx_date = iso_date(val(ws, row, date_col))
                if tx_date:
                    candidates.append(record("Salary", row, holder, kind, amount, tx_date,
                                             "Salary account movement", "Salary account",
                                             columns=f"{ws.cell(row, amount_col).coordinate}:{ws.cell(row, date_col).coordinate}"))
                else:
                    review.append({
                        "source_sheet": "Salary", "source_row": row, "account_holder": holder,
                        "transaction_type": kind, "amount": str(amount),
                        "reason": "Missing or unrecognized transaction date",
                        "source_columns": f"{ws.cell(row, amount_col).coordinate}:{ws.cell(row, date_col).coordinate}",
                    })

    # Expenses data is preserved as structured raw project evidence, not yet
    # imported: its project/installment/expense rows may duplicate Income/Office.
    ws = names["expenses data"]
    for row in range(2, ws.max_row + 1):
        cells = [val(ws, row, col) for col in range(1, min(ws.max_column, 35) + 1)]
        if not any(v is not None for v in cells):
            continue
        project = text(val(ws, row, 2))
        client = text(val(ws, row, 3))
        final_amount = number(val(ws, row, 4))
        # First installment block: F amount, G date, H mode.
        installment_amount = number(val(ws, row, 6))
        installment_date = iso_date(val(ws, row, 7))
        installment_mode = text(val(ws, row, 8))
        # Actual workbook layout (confirmed against populated source rows):
        # first project expense block K:P: K serial, L amount, M spacer,
        # N date, O received-by, P service. The prior version was shifted
        # one column right, which incorrectly returned zero project expenses.
        expense_desc = text(val(ws, row, 16))  # Service / expense purpose
        expense_amount = number(val(ws, row, 12))
        expense_date = iso_date(val(ws, row, 14))
        recipient = text(val(ws, row, 15))
        service = text(val(ws, row, 16))
        comments = text(val(ws, row, 17)) or text(val(ws, row, 18))
        # Second installment block: T:V (amount/date/mode).
        installment2_amount = number(val(ws, row, 20))
        installment2_date = iso_date(val(ws, row, 21))
        installment2_mode = text(val(ws, row, 22))
        # Second expense block: X:AC, following the same repeated structure:
        # X serial, Y amount, Z spacer, AA date, AB received-by, AC service.
        expense2_desc = text(val(ws, row, 29))
        expense2_amount = number(val(ws, row, 25))
        expense2_date = iso_date(val(ws, row, 27))
        recipient2 = text(val(ws, row, 28))
        service2 = text(val(ws, row, 29))
        comments2 = text(val(ws, row, 30))
        if project or client or final_amount or installment_amount or expense_amount or installment2_amount or expense2_amount:
            raw_project_rows.append({
                "source_sheet": "Expenses data", "source_row": row,
                "project": project, "client": client,
                "finalised_amount_reference_only": str(final_amount) if final_amount is not None else None,
                "installment_candidates": [
                    {
                        "amount": str(a) if a is not None else None,
                        "date": d, "mode": m, "source_columns": cols,
                    }
                    for a, d, m, cols in (
                        (installment_amount, installment_date, installment_mode, "F:H"),
                        (installment2_amount, installment2_date, installment2_mode, "T:V"),
                    ) if a is not None
                ],
                "expense_candidates": [
                    {
                        "description": desc, "amount": str(a) if a is not None else None,
                        "date": d, "recipient": who, "service": svc,
                        "comments": note, "source_columns": cols,
                    }
                    for desc, a, d, who, svc, note, cols in (
                        (expense_desc, expense_amount, expense_date, recipient, service, comments, "K:R"),
                        (expense2_desc, expense2_amount, expense2_date, recipient2, service2, comments2, "X:AD"),
                    ) if a is not None
                ],
                "note": "Review for overlap before any import; project blocks are not auto-imported.",
            })

    # Flag same-holder/date/amount candidates from different source sheets.
    signatures: dict[tuple[str, str, str, str], list[dict[str, Any]]] = defaultdict(list)
    for item in candidates:
        signatures[(item["account_holder"], item["transaction_type"],
                    item["transaction_date"], item["amount"])].append(item)
    duplicate_groups = [
        {"signature": {"account_holder": k[0], "transaction_type": k[1],
                       "date": k[2], "amount": k[3]}, "records": rows}
        for k, rows in signatures.items()
        if len({r["source_sheet"] for r in rows}) > 1
    ]

    totals: dict[str, dict[str, Decimal]] = defaultdict(lambda: defaultdict(Decimal))
    by_sheet: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    for item in candidates:
        totals[item["transaction_type"]][item["account_holder"]] += Decimal(item["amount"])
        by_sheet[item["source_sheet"]][item["transaction_type"]] += 1

    summary = {
        "source_file": args.workbook.name,
        "policy": {
            "accounting_source": "A_c balance workbook only",
            "gst_billing_accessed": False,
            "database_accessed": False,
            "database_modified": False,
            "balance_and_expense_sheets_are_reconciliation_only": True,
            "expenses_data_auto_imported": False,
            "undated_records_auto_imported": False,
            "duplicate_matches_are_flags_not_automatic_deletions": True,
        },
        "candidate_counts_by_sheet_and_type": {
            sheet: dict(counts) for sheet, counts in by_sheet.items()
        },
        "candidate_count": len(candidates),
        "undated_or_ambiguous_count": len(review),
        "expenses_data_project_rows_for_review": len(raw_project_rows),
        "possible_duplicate_groups_across_sheets": len(duplicate_groups),
        "candidate_totals_by_type_and_holder": {
            kind: {holder: str(amount) for holder, amount in holders.items()}
            for kind, holders in totals.items()
        },
        "candidates": candidates,
        "undated_or_ambiguous_records": review,
        "expenses_data_review_rows": raw_project_rows,
        "possible_duplicate_groups": duplicate_groups,
        "next_step": "Review mappings and duplicates; this file is a preview only, not an import file.",
    }
    args.output.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Read-only accounting preview created: {args.output.resolve()}")
    print(f"Transaction candidates: {len(candidates)}")
    print(f"Undated/ambiguous records: {len(review)}")
    print(f"Expenses data rows requiring overlap review: {len(raw_project_rows)}")
    print(f"Possible cross-sheet duplicate groups: {len(duplicate_groups)}")
    print("No database connection was opened; nothing was imported.")


if __name__ == "__main__":
    main()
