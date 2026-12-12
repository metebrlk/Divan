import { defineConfig, devices } from '@playwright/test';

// Uçtan uca testler gerçek bir PostgreSQL ve seed edilmiş demo verisiyle çalışır.
// Sunucu: `npm run build` sonrası `npm start` (CI'da webServer başlatır).
const port = Number(process.env.E2E_PORT ?? 3100);
const executablePath = process.env.PW_EXECUTABLE_PATH || undefined;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'off',
    locale: 'tr-TR',
    timezoneId: 'Europe/Istanbul',
    launchOptions: { executablePath },
  },
  projects: [
    { name: 'api', testMatch: /api\.spec\.ts/ },
    { name: 'desktop', testMatch: /ui\.spec\.ts/, use: { ...devices['Desktop Chrome'], launchOptions: { executablePath } } },
    { name: 'mobile', testMatch: /mobile\.spec\.ts/, use: { ...devices['Pixel 7'], launchOptions: { executablePath } } },
  ],
  webServer: process.env.E2E_NO_SERVER
    ? undefined
    : {
        command: `npm start -- -p ${port}`,
        url: `http://localhost:${port}/login`,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
