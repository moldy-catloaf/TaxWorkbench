-- Add client_tier column to work_item for denormalized access
ALTER TABLE work_item ADD COLUMN IF NOT EXISTS client_tier VARCHAR(20);

-- Backfill client_tier from client table
UPDATE work_item wi SET client_tier = (
    SELECT c.tier FROM client c WHERE c.id = wi.client_id
) WHERE wi.client_tier IS NULL;

CREATE INDEX IF NOT EXISTS idx_work_item_client_tier ON work_item(client_tier);

-- Align WorkType enum: REVIEW -> CONSULTING, ETC -> OTHER
UPDATE work_item SET type = 'CONSULTING' WHERE type = 'REVIEW';
UPDATE work_item SET type = 'OTHER' WHERE type = 'ETC';

-- Align TaxType values: Korean -> English enum
UPDATE work_item SET tax_type = 'CORPORATE_TAX' WHERE tax_type = '법인세';
UPDATE work_item SET tax_type = 'INCOME_TAX' WHERE tax_type = '소득세';
UPDATE work_item SET tax_type = 'VAT' WHERE tax_type = '부가가치세';
UPDATE work_item SET tax_type = 'WITHHOLDING_TAX' WHERE tax_type = '원천세';
