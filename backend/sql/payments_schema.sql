-- Payments schema (MySQL)
-- Run this once to enable payments tracking/reconciliation.
-- This table is used for both online (eSewa) and offline methods (COD/QR intent records).

CREATE TABLE IF NOT EXISTS order_payments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id BIGINT UNSIGNED NOT NULL,
  provider VARCHAR(32) NOT NULL,
  pid VARCHAR(255) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'NPR',
  status VARCHAR(32) NOT NULL DEFAULT 'initiated',
  ref_id VARCHAR(255) NULL,
  raw_return TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_order_payments_pid (pid),
  KEY idx_order_payments_order_id (order_id),
  CONSTRAINT fk_order_payments_order_id
    FOREIGN KEY (order_id) REFERENCES orders(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;
