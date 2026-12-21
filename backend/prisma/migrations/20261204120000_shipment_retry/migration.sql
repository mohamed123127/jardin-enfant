-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "shipmentRetryAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "orders_shipmentStatus_shipmentRetryAt_idx" ON "orders"("shipmentStatus", "shipmentRetryAt");

