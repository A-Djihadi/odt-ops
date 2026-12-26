import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.BASE_URL ?? 'http://localhost:8080';

export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // Le test de non-chevauchement des cellules (tests/tableau.spec.ts) tourne
    // aussi sous WebKit, moteur des iPhone, où le défaut a été constaté.
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, testMatch: /tableau\.spec\.ts|faq\.spec\.ts/ },
  ],
});
