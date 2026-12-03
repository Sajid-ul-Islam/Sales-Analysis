import { defineConfig } from 'vitest/config';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig({
  oxc: false,
  esbuild: {
    jsx: 'automatic',
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    exclude: process.env.RUN_LIVE_API_TESTS === 'true'
      ? ['node_modules/**']
      : [
          'node_modules/**',
          'tests/sync/verifyLiveTerminalSync.test.ts',
          'tests/sync/measureLiveApis.test.ts',
        ],
    testTimeout: 30000,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
