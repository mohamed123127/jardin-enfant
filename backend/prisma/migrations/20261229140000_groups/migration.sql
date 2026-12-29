-- CreateTable
CREATE TABLE "groups" (
    "id" SERIAL NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameFr" TEXT NOT NULL,

    CONSTRAINT "groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_groups" (
    "productId" INTEGER NOT NULL,
    "groupId" INTEGER NOT NULL,

    CONSTRAINT "product_groups_pkey" PRIMARY KEY ("productId","groupId")
);

-- CreateIndex
CREATE UNIQUE INDEX "groups_nameAr_key" ON "groups"("nameAr");

-- CreateIndex
CREATE UNIQUE INDEX "groups_nameFr_key" ON "groups"("nameFr");

-- CreateIndex
CREATE INDEX "product_groups_groupId_idx" ON "product_groups"("groupId");

-- AddForeignKey
ALTER TABLE "product_groups" ADD CONSTRAINT "product_groups_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_groups" ADD CONSTRAINT "product_groups_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;
