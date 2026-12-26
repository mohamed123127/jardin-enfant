-- CreateEnum
CREATE TYPE "OfferDiscountType" AS ENUM ('percent', 'amount');

-- AlterTable
ALTER TABLE "notify_subscribers" ALTER COLUMN "unsubscribeToken" SET DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

-- CreateTable
CREATE TABLE "product_offers" (
    "id" SERIAL NOT NULL,
    "productId" INTEGER NOT NULL,
    "linkedProductId" INTEGER NOT NULL,
    "textFr" TEXT NOT NULL,
    "textAr" TEXT NOT NULL,
    "discountType" "OfferDiscountType",
    "discountValue" INTEGER,
    "position" INTEGER NOT NULL,

    CONSTRAINT "product_offers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "product_offers_productId_idx" ON "product_offers"("productId");

-- CreateIndex
CREATE INDEX "product_offers_linkedProductId_idx" ON "product_offers"("linkedProductId");

-- AddForeignKey
ALTER TABLE "product_offers" ADD CONSTRAINT "product_offers_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_offers" ADD CONSTRAINT "product_offers_linkedProductId_fkey" FOREIGN KEY ("linkedProductId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
