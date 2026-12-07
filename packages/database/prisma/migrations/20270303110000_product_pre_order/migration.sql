-- Plan 2026-12-07-001 U3 (KTD-6): a product can take pre-orders, with an
-- optional day it ships from, and an order line keeps that day as the
-- customer was told it. Expand-only: every existing product reads off and
-- every existing line null; the older API image ignores the columns. RLS is
-- untouched (the tables' policies cover every column).

-- AlterTable
ALTER TABLE "Product" ADD COLUMN "preOrder" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "preOrderShipsFrom" DATE;

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN "shipsFrom" DATE;
