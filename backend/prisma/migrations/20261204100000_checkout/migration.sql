-- CreateEnum
CREATE TYPE "ShipmentStatus" AS ENUM ('none', 'creating', 'created', 'failed');

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "publicId" TEXT,
ADD COLUMN     "requestId" TEXT,
ADD COLUMN     "shipmentClaimedAt" TIMESTAMP(3),
ADD COLUMN     "shipmentError" TEXT,
ADD COLUMN     "shipmentStatus" "ShipmentStatus" NOT NULL DEFAULT 'none',
ADD COLUMN     "stopDeskId" TEXT,
ADD COLUMN     "stopDeskName" TEXT,
ADD COLUMN     "trackingNumber" TEXT;

-- Orders placed before this migration get their confirmation link id.
UPDATE "orders" SET "publicId" = gen_random_uuid()::text WHERE "publicId" IS NULL;

ALTER TABLE "orders" ALTER COLUMN "publicId" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "orders_publicId_key" ON "orders"("publicId");

-- CreateIndex
CREATE UNIQUE INDEX "orders_requestId_key" ON "orders"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "orders_trackingNumber_key" ON "orders"("trackingNumber");
