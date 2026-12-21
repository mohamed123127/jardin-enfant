import '../common/load-env.js';
import { readFileSync } from 'node:fs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { productBarcode, variantBarcode } from '../products/barcode.js';

/**
 * Imports the data of the old store (prisma/legacy/legacy-data.json, made from
 * its SQL dump) into the new schema. Product ids are kept, so old links such as
 * /store/12 still work. With --reset the catalog is emptied first.
 *
 *   npm run db:import-legacy -- --reset
 */
interface LegacyData {
  colors: { nameFr: string; nameAr: string; hex: string }[];
  sizes: { name: number; unitName: 'months' | 'years' }[];
  products: {
    id: number;
    name: string;
    description: string;
    purchasePrice: number;
    sellingPrice: number;
    oldPrice: number | null;
    isVisible: boolean;
    createdAt: string;
    images: string[];
  }[];
  variants: {
    productId: number;
    color: string;
    size: [number, 'months' | 'years'];
    stock: number;
  }[];
}

const data = JSON.parse(
  readFileSync('prisma/legacy/legacy-data.json', 'utf8'),
) as LegacyData;
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

try {
  const existing = await prisma.product.count();
  if (existing > 0 && !process.argv.includes('--reset')) {
    throw new Error(
      `The database already has ${existing} products. Run again with --reset to replace the catalog.`,
    );
  }

  await prisma.$transaction(
    async (tx) => {
      await tx.image.deleteMany();
      await tx.variant.deleteMany();
      await tx.product.deleteMany();
      await tx.size.deleteMany();
      await tx.color.deleteMany();

      const colors = new Map<string, number>();
      for (const color of data.colors) {
        const row = await tx.color.create({ data: color });
        colors.set(color.nameFr, row.id);
      }
      const sizes = new Map<string, number>();
      for (const { name, unitName } of data.sizes) {
        const order = unitName === 'months' ? name : name * 12;
        const row = await tx.size.create({ data: { name, maxName: name, unitName, order } });
        sizes.set(`${name}-${unitName}`, row.id);
      }

      for (const p of data.products) {
        const variants = data.variants.filter((v) => v.productId === p.id);
        const barcode = productBarcode(p.id);
        await tx.product.create({
          data: {
            id: p.id,
            barcode,
            name: p.name,
            description: p.description,
            purchasePrice: p.purchasePrice,
            sellingPrice: p.sellingPrice,
            oldPrice: p.oldPrice,
            gender: 'unisex',
            isVisible: p.isVisible,
            lastVariantNumber: variants.length,
            createdAt: new Date(p.createdAt),
          },
        });
        for (const [i, v] of variants.entries()) {
          await tx.variant.create({
            data: {
              productId: p.id,
              colorId: colors.get(v.color)!,
              sizeId: sizes.get(`${v.size[0]}-${v.size[1]}`)!,
              barcode: BigInt(variantBarcode(barcode, i + 1)),
              stock: v.stock,
            },
          });
        }
        for (const [i, path] of p.images.entries()) {
          await tx.image.create({
            data: { productId: p.id, path, isMain: i === 0, position: i },
          });
        }
      }

      // Rows were inserted with explicit product ids: move the sequence past them.
      await tx.$executeRaw`SELECT setval(pg_get_serial_sequence('"products"', 'id'), (SELECT COALESCE(MAX(id), 1) FROM "products"))`;
    },
    { timeout: 120_000 },
  );

  console.log(
    `Imported ${data.products.length} products, ${data.variants.length} variants, ${data.products.reduce((n, p) => n + p.images.length, 0)} images.`,
  );
} finally {
  await prisma.$disconnect();
}
