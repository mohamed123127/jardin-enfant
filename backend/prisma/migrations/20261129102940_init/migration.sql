-- CreateEnum
CREATE TYPE "SizeUnit" AS ENUM ('months', 'years');

-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('boy', 'girl', 'unisex');

-- CreateTable
CREATE TABLE "colors" (
    "id" SERIAL NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameFr" TEXT NOT NULL,
    "hex" TEXT NOT NULL,

    CONSTRAINT "colors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sizes" (
    "id" SERIAL NOT NULL,
    "name" INTEGER NOT NULL,
    "unitName" "SizeUnit" NOT NULL,
    "order" INTEGER NOT NULL,

    CONSTRAINT "sizes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" SERIAL NOT NULL,
    "barcode" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "purchasePrice" INTEGER NOT NULL,
    "sellingPrice" INTEGER NOT NULL,
    "oldPrice" INTEGER,
    "gender" "Gender" NOT NULL,
    "isVisible" BOOLEAN NOT NULL DEFAULT true,
    "lastVariantNumber" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "variants" (
    "id" SERIAL NOT NULL,
    "productId" INTEGER NOT NULL,
    "sizeId" INTEGER NOT NULL,
    "colorId" INTEGER NOT NULL,
    "barcode" BIGINT NOT NULL,
    "stock" INTEGER NOT NULL,

    CONSTRAINT "variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "images" (
    "id" SERIAL NOT NULL,
    "productId" INTEGER NOT NULL,
    "colorId" INTEGER,
    "path" TEXT NOT NULL,
    "isMain" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "images_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "colors_nameAr_key" ON "colors"("nameAr");

-- CreateIndex
CREATE UNIQUE INDEX "colors_nameFr_key" ON "colors"("nameFr");

-- CreateIndex
CREATE UNIQUE INDEX "colors_hex_key" ON "colors"("hex");

-- CreateIndex
CREATE UNIQUE INDEX "sizes_name_unitName_key" ON "sizes"("name", "unitName");

-- CreateIndex
CREATE UNIQUE INDEX "products_barcode_key" ON "products"("barcode");

-- CreateIndex
CREATE INDEX "products_createdAt_id_idx" ON "products"("createdAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX "variants_barcode_key" ON "variants"("barcode");

-- CreateIndex
CREATE UNIQUE INDEX "variants_productId_sizeId_colorId_key" ON "variants"("productId", "sizeId", "colorId");

-- CreateIndex
CREATE UNIQUE INDEX "images_path_key" ON "images"("path");

-- CreateIndex
CREATE INDEX "images_productId_idx" ON "images"("productId");

-- AddForeignKey
ALTER TABLE "variants" ADD CONSTRAINT "variants_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "variants" ADD CONSTRAINT "variants_sizeId_fkey" FOREIGN KEY ("sizeId") REFERENCES "sizes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "variants" ADD CONSTRAINT "variants_colorId_fkey" FOREIGN KEY ("colorId") REFERENCES "colors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "images" ADD CONSTRAINT "images_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "images" ADD CONSTRAINT "images_colorId_fkey" FOREIGN KEY ("colorId") REFERENCES "colors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Rules Prisma cannot express: one main image per product, and value ranges.
CREATE UNIQUE INDEX "images_one_main_per_product" ON "images"("productId") WHERE "isMain";
ALTER TABLE "colors" ADD CONSTRAINT "colors_hex_format" CHECK ("hex" ~ '^#[0-9A-Fa-f]{6}$');
ALTER TABLE "sizes" ADD CONSTRAINT "sizes_name_positive" CHECK ("name" > 0);
ALTER TABLE "products" ADD CONSTRAINT "products_barcode_9_digits" CHECK ("barcode" BETWEEN 100000000 AND 999999999);
ALTER TABLE "products" ADD CONSTRAINT "products_prices_valid" CHECK ("purchasePrice" >= 0 AND "sellingPrice" >= 0 AND ("oldPrice" IS NULL OR "oldPrice" > "sellingPrice"));
ALTER TABLE "products" ADD CONSTRAINT "products_variant_number_range" CHECK ("lastVariantNumber" BETWEEN 0 AND 999);
ALTER TABLE "variants" ADD CONSTRAINT "variants_barcode_12_digits" CHECK ("barcode" BETWEEN 100000000000 AND 999999999999);
ALTER TABLE "variants" ADD CONSTRAINT "variants_stock_not_negative" CHECK ("stock" >= 0);
