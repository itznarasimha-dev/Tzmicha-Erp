import { defineConfig } from 'playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  retries: 0,
  workers: 1,
  use: {
    baseURL: 'http://localhost:5173',
    viewport: { width: 1440, height: 900 },
    trace: 'on',
  },
  projects: [
    {
      name: 'smoke',
      testMatch: /(smoke|business|hr-structure)\.spec\.ts$/,
      use: { browserName: 'chromium' },
    },
  ],
});
