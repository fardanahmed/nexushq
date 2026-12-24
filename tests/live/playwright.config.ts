import { defineConfig, devices } from '@playwright/test';

// Runs against the site people use, not a local copy. Its booking lives in a test account that is deleted after a day.
export default defineConfig({
  retries: 2,
  reporter: 'list',
  use: {
    ...devices['Pixel 7'],
    baseURL: 'https://www.nexushq.tech',
    channel: process.env.PLAYWRIGHT_CHANNEL,
  },
});
