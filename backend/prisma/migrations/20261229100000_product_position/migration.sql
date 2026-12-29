-- AlterTable
ALTER TABLE "products" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;

-- Keep today's order (newest first) as the starting order of the store.
UPDATE "products" p SET "position" = r.rn
FROM (SELECT id, ROW_NUMBER() OVER (ORDER BY "createdAt" DESC, id DESC) AS rn FROM "products") r
WHERE p.id = r.id;

-- CreateIndex
CREATE INDEX "products_position_id_idx" ON "products"("position", "id");
