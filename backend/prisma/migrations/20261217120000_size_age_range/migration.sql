-- AlterTable: a size is an age range. A single age has maxName = name.
ALTER TABLE "sizes" ADD COLUMN "maxName" INTEGER;
UPDATE "sizes" SET "maxName" = "name";
ALTER TABLE "sizes" ALTER COLUMN "maxName" SET NOT NULL;

-- DropIndex
DROP INDEX "sizes_name_unitName_key";

-- CreateIndex
CREATE UNIQUE INDEX "sizes_name_maxName_unitName_key" ON "sizes"("name", "maxName", "unitName");
