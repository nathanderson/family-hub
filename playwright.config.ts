import { defineConfig } from '@playwright/test';

const PORT = 4179;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: true,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    // The frame's size, in a time zone other than the one in the settings.
    viewport: { width: 1080, height: 1920 },
    hasTouch: true,
    timezoneId: 'Asia/Tokyo',
  },
  webServer: {
    command: `node tests/e2e/server.ts ${PORT}`,
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: false,
  },
});
