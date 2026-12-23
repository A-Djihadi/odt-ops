// Captures des pages à 390 et 1440 px pour les PR (lot 1).
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.BASE_URL ?? 'http://localhost:8080';
const outDir = resolve(root, 'docs/captures/lot1');
mkdirSync(outDir, { recursive: true });

const pages = [
  { slug: 'accueil', url: '/' },
  { slug: 'cron', url: '/outils/cron-explique/' },
  { slug: 'cidr', url: '/outils/calculateur-cidr/' },
  { slug: 'jwt', url: '/outils/decodeur-jwt/' },
];

const browser = await chromium.launch();
for (const { slug, url } of pages) {
  for (const w of [390, 1440]) {
    const page = await browser.newPage({ viewport: { width: w, height: w === 390 ? 844 : 900 } });
    await page.goto(`${BASE}${url}`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: resolve(outDir, `${slug}-${w}.png`), fullPage: false });
    await page.close();
  }
}
await browser.close();
console.log('captures écrites dans', outDir);
