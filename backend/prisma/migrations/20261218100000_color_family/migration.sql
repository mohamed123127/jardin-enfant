-- CreateEnum
CREATE TYPE "ColorFamily" AS ENUM ('black', 'white', 'gray', 'red', 'pink', 'orange', 'yellow', 'green', 'blue', 'purple', 'brown', 'beige');

-- AlterTable
ALTER TABLE "colors" ADD COLUMN "family" "ColorFamily" NOT NULL DEFAULT 'gray';

-- Put each existing color in the basic color closest to its hex.
UPDATE "colors" c SET "family" = nearest.family
FROM (
  SELECT c2."id", (
    SELECT b.family FROM (VALUES
      ('black'::"ColorFamily", 0, 0, 0),
      ('white', 255, 255, 255),
      ('gray', 128, 128, 128),
      ('red', 220, 38, 38),
      ('pink', 244, 114, 182),
      ('orange', 249, 115, 22),
      ('yellow', 250, 204, 21),
      ('green', 34, 163, 74),
      ('blue', 37, 99, 235),
      ('purple', 147, 51, 234),
      ('brown', 120, 72, 36),
      ('beige', 232, 213, 183)
    ) AS b(family, r, g, bl)
    ORDER BY power(('x' || substr(c2."hex", 2, 2))::bit(8)::int - b.r, 2)
           + power(('x' || substr(c2."hex", 4, 2))::bit(8)::int - b.g, 2)
           + power(('x' || substr(c2."hex", 6, 2))::bit(8)::int - b.bl, 2)
    LIMIT 1
  ) AS family
  FROM "colors" c2
) nearest
WHERE nearest."id" = c."id";
