import { defineConfig, devices } from '@playwright/test';

/**
 * Smoke tests against a running stack (frontend + backend). By default they target
 * http://localhost:3000; set E2E_BASE_URL to test another deployment. When E2E_START=1
 * the frontend dev server is started automatically (the backend must already be up).
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: process.env.E2E_START
    ? { command: 'npm run dev', url: baseURL, reuseExistingServer: true, timeout: 120_000 }
    : undefined,
});
