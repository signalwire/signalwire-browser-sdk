import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    include: ['scripts/dual-repo/__tests__/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json'],
      include: [
        'scripts/dual-repo/commands/**/*.ts',
        'scripts/dual-repo/utils/**/*.ts',
        'scripts/dual-repo/constants.ts',
      ],
      exclude: ['scripts/dual-repo/__tests__/**'],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 75,
        statements: 80,
      },
    },
  },
});
