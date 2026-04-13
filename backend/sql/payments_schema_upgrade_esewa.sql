-- Upgrade existing order_payments table for eSewa compatibility.
-- Run this once if your table was created with older enum-only schema.

ALTER TABLE order_payments
  MODIFY COLUMN provider VARCHAR(32) NOT NULL,
  MODIFY COLUMN status VARCHAR(32) NOT NULL DEFAULT 'initiated';

ALTER TABLE order_payments
  ADD COLUMN IF NOT EXISTS ref_id VARCHAR(255) NULL AFTER status,
  ADD COLUMN IF NOT EXISTS raw_return TEXT NULL AFTER ref_id;

