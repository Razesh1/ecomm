-- Delivery zones schema (MySQL)
-- Run this once to configure delivery availability and fees.

CREATE TABLE IF NOT EXISTS delivery_zones (
  id INT NOT NULL AUTO_INCREMENT,
  city VARCHAR(128) NOT NULL,
  delivery_fee DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  cod_available TINYINT(1) NOT NULL DEFAULT 1,
  eta_days_min INT NOT NULL DEFAULT 1,
  eta_days_max INT NOT NULL DEFAULT 2,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_delivery_zones_city (city),
  KEY idx_delivery_zones_active (is_active)
) ENGINE=InnoDB;

-- Seed defaults (edit fees as you want)
INSERT INTO delivery_zones (city, delivery_fee, cod_available, eta_days_min, eta_days_max, is_active)
VALUES
  ('Kathmandu', 100.00, 1, 1, 2, 1),
  ('Lalitpur', 120.00, 1, 1, 2, 1),
  ('Bhaktapur', 150.00, 1, 1, 3, 1)
ON DUPLICATE KEY UPDATE
  delivery_fee=VALUES(delivery_fee),
  cod_available=VALUES(cod_available),
  eta_days_min=VALUES(eta_days_min),
  eta_days_max=VALUES(eta_days_max),
  is_active=VALUES(is_active);

