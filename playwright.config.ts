import { defineConfig, devices } from '@playwright/test';

// The API runs from the nexushq-backend repository with a throwaway database.
const backend = process.env.NEXUSHQ_BACKEND_DIR || '../nexushq-backend';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:4321',
    trace: 'on-first-retry',
    timezoneId: 'Asia/Karachi',
    channel: process.env.PLAYWRIGHT_CHANNEL,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npm run dev:memory',
      cwd: backend,
      port: 5000,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: 'pnpm run dev',
      url: 'http://localhost:4321',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: { PUBLIC_BACKEND_API_URL: 'http://localhost:5000' },
    },
  ],
});
