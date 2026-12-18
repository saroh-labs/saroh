-- Plan 2026-12-07-001 U1: the buyer's GSTIN on an order placed at the
-- site's checkout, for its invoice's bill-to. Nullable; every existing order
-- reads unchanged. Expand-only: the older API image ignores the column.
-- RLS is untouched (the Order table's policy covers every column).

-- AlterTable
ALTER TABLE "Order" ADD COLUMN "gstin" TEXT;
