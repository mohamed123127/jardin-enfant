// Side-effect module: import it first so process.env is filled before anything reads it.
try {
  process.loadEnvFile('.env');
} catch {
  // No .env file: variables must come from the environment.
}
