import '../common/load-env.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { hashPassword } from '../auth/password.js';
import { PrismaClient } from '../generated/prisma/client.js';

/**
 * Creates (or resets the password of) an admin. This is how the first admin is
 * made, since the dashboard needs one to sign in.
 *
 *   npm run admin:create -- "Name" email@example.com "a password"
 */
const [name, email, password] = process.argv.slice(2);
if (!name || !email || !password || password.length < 8) {
  console.error('Usage: npm run admin:create -- "Name" email "password (8+ characters)"');
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
try {
  const passwordHash = await hashPassword(password);
  const admin = await prisma.admin.upsert({
    where: { email: email.toLowerCase() },
    create: { name, email: email.toLowerCase(), passwordHash },
    update: { name, passwordHash },
  });
  console.log(`Admin #${admin.id} ready: ${admin.email}`);
} finally {
  await prisma.$disconnect();
}
