-- Order fulfillment schema (MySQL)
-- Run this once to store courier/tracking info for shipped orders.

CREATE TABLE IF NOT EXISTS order_fulfillment (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id BIGINT UNSIGNED NOT NULL,
  courier_name VARCHAR(128) NULL,
  tracking_number VARCHAR(128) NULL,
  tracking_url VARCHAR(500) NULL,
  shipped_at TIMESTAMP NULL,
  delivered_at TIMESTAMP NULL,
  notes VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_order_fulfillment_order_id (order_id),
  CONSTRAINT fk_order_fulfillment_order_id
    FOREIGN KEY (order_id) REFERENCES orders(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

