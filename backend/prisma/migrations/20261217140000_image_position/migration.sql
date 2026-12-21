-- AlterTable: the admin orders the images of a product. Existing images keep their id order.
ALTER TABLE "images" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;

UPDATE "images" SET "position" = ranked."position"
FROM (
  SELECT "id", (ROW_NUMBER() OVER (PARTITION BY "productId" ORDER BY "id") - 1)::INTEGER AS "position"
  FROM "images"
) AS ranked
WHERE "images"."id" = ranked."id";
