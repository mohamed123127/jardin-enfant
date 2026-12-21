-- CreateEnum
CREATE TYPE "CostCurrency" AS ENUM ('DA', 'USD', 'EUR', 'RMB');

-- CreateEnum
CREATE TYPE "PriceMode" AS ENUM ('manual', 'percentage', 'multiplier', 'formula');

-- AlterTable
ALTER TABLE "products" ALTER COLUMN "description" SET DEFAULT '';

-- CreateTable
CREATE TABLE "settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "couponsEarning" BOOLEAN NOT NULL DEFAULT false,
    "rateUsd" DOUBLE PRECISION NOT NULL,
    "rateEur" DOUBLE PRECISION NOT NULL,
    "rateRmb" DOUBLE PRECISION NOT NULL,
    "defaultShipping" INTEGER NOT NULL,
    "defaultOtherFees" INTEGER NOT NULL,
    "defaultCurrency" "CostCurrency" NOT NULL,
    "defaultMode" "PriceMode" NOT NULL,
    "defaultMargin" DOUBLE PRECISION NOT NULL,
    "defaultMultiplier" DOUBLE PRECISION NOT NULL,
    "defaultFormula" TEXT NOT NULL,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "size_measures" (
    "id" SERIAL NOT NULL,
    "productId" INTEGER NOT NULL,
    "sizeId" INTEGER NOT NULL,
    "shirtLength" INTEGER,
    "sleeveLength" INTEGER,
    "pantsLength" INTEGER,

    CONSTRAINT "size_measures_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "size_measures_productId_sizeId_key" ON "size_measures"("productId", "sizeId");

-- AddForeignKey
ALTER TABLE "size_measures" ADD CONSTRAINT "size_measures_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "size_measures" ADD CONSTRAINT "size_measures_sizeId_fkey" FOREIGN KEY ("sizeId") REFERENCES "sizes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The one settings row. Coupon earning starts off.
INSERT INTO "settings" ("id", "couponsEarning", "rateUsd", "rateEur", "rateRmb", "defaultShipping", "defaultOtherFees", "defaultCurrency", "defaultMode", "defaultMargin", "defaultMultiplier", "defaultFormula")
VALUES (1, false, 240, 260, 33, 0, 0, 'DA', 'manual', 30, 2, '');
