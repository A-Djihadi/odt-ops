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
    // aussi sous WebKit, moteur des iPhone, où le défaut a été constaté. Les
    // constructeurs (dont Azure Pipelines) tournent aussi sous WebKit pour
    // vérifier le changement de cible et les captures à 390 et 1440 px.
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, testMatch: /tableau\.spec\.ts|faq\.spec\.ts|constructeur\.spec\.ts|validateur-yaml\.spec\.ts|validateur-kubernetes\.spec\.ts|finitions\.spec\.ts|comparateur\.spec\.ts|infra\.spec\.ts/ },
  ],
});
