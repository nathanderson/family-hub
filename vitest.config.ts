import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    // Deliberately not the time zone used in the tests' settings.
    env: { TZ: 'Asia/Tokyo' },
  },
});
