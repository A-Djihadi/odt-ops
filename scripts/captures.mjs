// Captures des pages à 390 et 1440 px pour la PR (ticket 1).
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.BASE_URL ?? 'http://localhost:8080';
const outDir = resolve(root, 'reports/captures');
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
const cibles = [
  { path: 'accueil', w: 390 },
  { path: 'cron', w: 390 },
  { path: 'accueil', w: 1440 },
  { path: 'cron', w: 1440 },
];
for (const { path, w } of cibles) {
  const page = await browser.newPage({ viewport: { width: w, height: w === 390 ? 844 : 900 } });
  await page.goto(`${BASE}${path === 'accueil' ? '/' : '/outils/cron-explique/'}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: resolve(outDir, `${path}-${w}.png`), fullPage: false });
  await page.close();
}
await browser.close();
console.log('captures écrites dans', outDir);
