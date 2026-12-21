-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "couponCode" TEXT,
ADD COLUMN     "discount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "trackingCheckedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "order_items" ADD COLUMN     "oldPrice" INTEGER;

-- CreateTable
CREATE TABLE "coupons" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "value" INTEGER NOT NULL,
    "earnedOrderId" INTEGER,
    "redeemedOrderId" INTEGER,
    "activatedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "disabledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coupons_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "coupons_code_key" ON "coupons"("code");

-- CreateIndex
CREATE UNIQUE INDEX "coupons_earnedOrderId_key" ON "coupons"("earnedOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "coupons_redeemedOrderId_key" ON "coupons"("redeemedOrderId");

-- CreateIndex
CREATE INDEX "coupons_createdAt_id_idx" ON "coupons"("createdAt", "id");

-- AddForeignKey
ALTER TABLE "coupons" ADD CONSTRAINT "coupons_earnedOrderId_fkey" FOREIGN KEY ("earnedOrderId") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupons" ADD CONSTRAINT "coupons_redeemedOrderId_fkey" FOREIGN KEY ("redeemedOrderId") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

