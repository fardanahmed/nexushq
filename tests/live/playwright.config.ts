import { defineConfig, devices } from '@playwright/test';

// Runs against the site people use, not a local copy. It makes no account and no booking.
export default defineConfig({
  retries: 2,
  reporter: 'list',
  use: {
    ...devices['Pixel 7'],
    baseURL: 'https://www.nexushq.tech',
    channel: process.env.PLAYWRIGHT_CHANNEL,
  },
});
