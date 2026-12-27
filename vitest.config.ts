import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The colour test reads the real tokens; by default Vitest replaces CSS files with an empty string.
    css: { include: [/(tokens|base)\.css/] },
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    // Headroom for slow, shared CI/Vercel build machines (2 cores).
    testTimeout: 20_000,
  },
});
