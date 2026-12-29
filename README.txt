DesignReify backend implementation patch

This patch implements:
- project-to-proprietor many-to-many assignment and proprietor filtering
- proprietor ledgers linked to user IDs, plus one Company ledger
- automatic proprietor ledger creation during initial proprietor setup and approval
- transaction payment_mode + payment_method (Cash, Bank Transfer, UPI, NEFT)
- cash/online totals in accounting summary
- project totals and per-proprietor financial breakdowns

IMPORTANT:
1. Close the backend process.
2. Run apply.ps1 from the extracted patch folder in PowerShell.
3. Take a fresh PostgreSQL backup before running the SQL migration.
4. Run the SQL migration using the actual database name/user from backend/.env.
5. Compile the backend before starting it.

This patch intentionally keeps account_holder_id nullable in the database because
older records may exist. The API enforces a ledger on all newly created transactions.
It does not delete billing records or project history.

The frontend components still need the matching UI update after this backend patch.
