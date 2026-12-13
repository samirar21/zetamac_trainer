import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Headroom for slow, shared CI/Vercel build machines (2 cores).
    testTimeout: 20_000,
  },
});
