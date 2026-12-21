// Database tests run only against the test database, never the dev one.
try {
  process.loadEnvFile('.env');
} catch {
  // Variables may come from the environment (CI).
}

const url = process.env.TEST_DATABASE_URL;
if (!url?.endsWith('_test')) {
  throw new Error(
    'TEST_DATABASE_URL must be set and point to a database ending in _test',
  );
}
process.env.DATABASE_URL = url;

process.env.SESSION_SECRET ??= 'test-secret-test-secret-test-secret-0000';

// Most suites send many requests from one address: limits are off unless a test turns them on.
process.env.RATE_LIMIT ??= 'off';
