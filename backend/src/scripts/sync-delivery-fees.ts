import '../common/load-env.js';
import { createClient } from '@dz-delivery/core';
import { PrismaPg } from '@prisma/adapter-pg';
import { parseEcomTariffs } from '../delivery/ecom-tariffs.js';
import { PrismaClient } from '../generated/prisma/client.js';

/**
 * Copies the E-com delivery prices into the wilayas table (codes 1 to 58), so
 * the checkout charges what E-com bills. Run it again when E-com changes its prices.
 *
 *   npm run delivery:sync-fees
 */
const { ECOM_API_KEY, ECOM_API_TOKEN } = process.env;
if (!ECOM_API_KEY || !ECOM_API_TOKEN) {
  console.error('Set ECOM_API_KEY and ECOM_API_TOKEN in .env first.');
  process.exit(1);
}

const carrier = createClient('ecom', { apiKey: ECOM_API_KEY, apiToken: ECOM_API_TOKEN });
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
try {
  const quote = await carrier.getFees({ toWilayaId: 16 });
  const tariffs = parseEcomTariffs(quote.raw);
  await prisma.$transaction(
    tariffs.map(({ id, homeFee, deskFee }) =>
      prisma.wilaya.update({ where: { id }, data: { homeFee, deskFee } }),
    ),
  );
  console.log(`Fees updated for ${tariffs.length} wilayas.`);
} finally {
  await prisma.$disconnect();
}
