-- Cart reliability constraints (MySQL)
-- Run these once on your database to harden cart behavior in production.

-- 1) One cart per user
-- If you already have duplicate carts per user, clean them up before adding this.
-- Example cleanup (manual): keep the smallest id per user, move items, delete others.
ALTER TABLE carts
  ADD UNIQUE KEY uq_carts_user_id (user_id);

-- 2) One line per product per cart
ALTER TABLE cart_items
  ADD UNIQUE KEY uq_cart_items_cart_product (cart_id, product_id);

-- 3) Helpful indexes
CREATE INDEX idx_cart_items_cart_id ON cart_items (cart_id);
CREATE INDEX idx_cart_items_product_id ON cart_items (product_id);

-- Optional: foreign keys (only if your schema uses InnoDB + you want FK enforcement)
-- ALTER TABLE carts
--   ADD CONSTRAINT fk_carts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
-- ALTER TABLE cart_items
--   ADD CONSTRAINT fk_cart_items_cart FOREIGN KEY (cart_id) REFERENCES carts(id) ON DELETE CASCADE;
-- ALTER TABLE cart_items
--   ADD CONSTRAINT fk_cart_items_product FOREIGN KEY (product_id) REFERENCES products(id);

