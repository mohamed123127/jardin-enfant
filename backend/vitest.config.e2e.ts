import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    exclude: ['node_modules/**', 'dist/**'],
    setupFiles: ['./test/setup-env.ts'],
    // All files share one test database, so they run one after another.
    fileParallelism: false,
  },
});
