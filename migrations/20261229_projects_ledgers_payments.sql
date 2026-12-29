-- DesignReify accounting restructure (PostgreSQL)
-- Run once after taking a database backup. This migration is additive:
-- it does not delete projects, transactions, account holders or billing documents.

BEGIN;

ALTER TABLE account_holders
    ADD COLUMN IF NOT EXISTS ledger_type VARCHAR(20) NOT NULL DEFAULT 'LEGACY';
ALTER TABLE account_holders
    ADD COLUMN IF NOT EXISTS user_id UUID NULL REFERENCES users(id) ON DELETE RESTRICT;
ALTER TABLE account_holders ALTER COLUMN name TYPE VARCHAR(255);
CREATE UNIQUE INDEX IF NOT EXISTS uq_account_holders_user_id
    ON account_holders(user_id) WHERE user_id IS NOT NULL;

ALTER TABLE financial_transactions
    ADD COLUMN IF NOT EXISTS payment_mode VARCHAR(12);
ALTER TABLE financial_transactions
    ADD COLUMN IF NOT EXISTS payment_method VARCHAR(24);

-- Preserve the old app's payment-mode values stored in reference.
UPDATE financial_transactions
SET payment_mode = CASE
    WHEN lower(coalesce(reference, '')) = 'cash' THEN 'cash'
    ELSE 'online'
END
WHERE payment_mode IS NULL;

UPDATE financial_transactions
SET payment_method = CASE
    WHEN payment_mode = 'cash' THEN 'cash'
    ELSE 'bank_transfer'
END
WHERE payment_method IS NULL;

ALTER TABLE financial_transactions
    ALTER COLUMN payment_mode SET DEFAULT 'cash',
    ALTER COLUMN payment_mode SET NOT NULL,
    ALTER COLUMN payment_method SET DEFAULT 'cash',
    ALTER COLUMN payment_method SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_financial_transactions_payment_mode'
    ) THEN
        ALTER TABLE financial_transactions
        ADD CONSTRAINT ck_financial_transactions_payment_mode
        CHECK (payment_mode IN ('cash', 'online'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_financial_transactions_payment_method'
    ) THEN
        ALTER TABLE financial_transactions
        ADD CONSTRAINT ck_financial_transactions_payment_method
        CHECK (
            (payment_mode = 'cash' AND payment_method = 'cash')
            OR
            (payment_mode = 'online' AND payment_method IN ('bank_transfer', 'upi', 'neft'))
        );
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS project_proprietors (
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    PRIMARY KEY (project_id, user_id)
);
CREATE INDEX IF NOT EXISTS ix_project_proprietors_user_id
    ON project_proprietors(user_id);

-- Promote an existing Company account row if present; otherwise create one.
UPDATE account_holders
SET ledger_type = 'COMPANY', user_id = NULL, is_active = TRUE
WHERE lower(name) = 'company';

INSERT INTO account_holders (id, name, notes, is_active, ledger_type, created_at, updated_at)
SELECT gen_random_uuid(), 'Company',
       'Business-level income and expenses not attributed to a proprietor.',
       TRUE, 'COMPANY', now(), now()
WHERE NOT EXISTS (
    SELECT 1 FROM account_holders WHERE ledger_type = 'COMPANY'
);

COMMIT;
