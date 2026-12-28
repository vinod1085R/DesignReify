"""Inspect the A_c balance workbook structure before importing accounting records.

This is intentionally read-only. It never writes to the database and never reads
GST Billing. The output is a local JSON profile used to finalize a deterministic,
duplicate-safe importer without guessing column meanings.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from openpyxl import load_workbook


ACCOUNTING_SHEETS = {
    "income",
    "expense",
    "balance",
    "office",
    "expenses data",
    "salary",
}
EXCLUDED_SHEETS = {"client search"}


def clean(value: Any) -> Any:
    if value is None:
        return None
    if hasattr(value, "isoformat"):
        try:
            return value.isoformat()
        except Exception:
            pass
    if isinstance(value, (str, int, float, bool)):
        return value
    return str(value)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("workbook", type=Path, help="Path to A_c balance .xlsx")
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("accounting_workbook_profile.json"),
        help="Output JSON profile path",
    )
    args = parser.parse_args()

    if not args.workbook.is_file():
        raise SystemExit(f"Workbook not found: {args.workbook}")

    # data_only=True gives calculated values where Excel cached them.
    wb_values = load_workbook(args.workbook, read_only=False, data_only=True)
    # Formula view is used only to flag formula-driven cells for review.
    wb_formulas = load_workbook(args.workbook, read_only=False, data_only=False)

    profile: dict[str, Any] = {
        "source_file": args.workbook.name,
        "policy": {
            "accounting_source": "A_c balance workbook only",
            "gst_billing_imported": False,
            "client_search_is_transaction_source": False,
            "balance_sheet_is_reconciliation_only": True,
            "overlap_warning": (
                "Expenses data may overlap Income/Expense/Office/Salary rows; "
                "do not import it until each row is reconciled to a unique source."
            ),
        },
        "sheets": [],
    }

    for ws in wb_values.worksheets:
        title = ws.title.strip()
        normalized = title.casefold()
        if normalized == "client search":
            classification = "lookup_only_excluded"
        elif normalized == "balance":
            classification = "reconciliation_only_excluded_from_transactions"
        elif normalized in ACCOUNTING_SHEETS:
            classification = "candidate_accounting_sheet_requires_column_review"
        else:
            classification = "unrecognized_excluded_pending_review"

        nonempty_rows = []
        for row in ws.iter_rows():
            values = [clean(cell.value) for cell in row]
            if any(value is not None for value in values):
                nonempty_rows.append(values)

        formula_cells = []
        formula_ws = wb_formulas[ws.title]
        for row in formula_ws.iter_rows():
            for cell in row:
                if isinstance(cell.value, str) and cell.value.startswith("="):
                    formula_cells.append(cell.coordinate)

        profile["sheets"].append(
            {
                "name": ws.title,
                "classification": classification,
                "max_row": ws.max_row,
                "max_column": ws.max_column,
                "nonempty_row_count": len(nonempty_rows),
                "merged_ranges": [str(rng) for rng in ws.merged_cells.ranges],
                "formula_cell_count": len(formula_cells),
                "formula_cell_examples": formula_cells[:30],
                "first_35_nonempty_rows": nonempty_rows[:35],
            }
        )

    args.output.write_text(json.dumps(profile, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Read-only workbook profile created: {args.output.resolve()}")
    print("No database connection was opened and no records were imported.")
    print("Only candidate accounting sheets are profiled; GST Billing is not accessed.")


if __name__ == "__main__":
    main()
