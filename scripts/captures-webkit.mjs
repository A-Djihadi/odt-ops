// Captures WebKit de la page constructeur Azure, 390 et 1440 px, clair et sombre.
// Usage : BASE_URL=http://127.0.0.1:8097 node scripts/captures-webkit.mjs
import { webkit } from '@playwright/test';

const base = process.env.BASE_URL ?? 'http://127.0.0.1:8097';
const pages = ['/azure-pipelines/', '/jenkins/', '/jenkins-shared-library/'];
const tailles = [{ w: 390, h: 844, nom: '390' }, { w: 1440, h: 900, nom: '1440' }];
const schemes = [{ scheme: 'light', nom: 'light' }, { scheme: 'dark', nom: 'dark' }];

const browser = await webkit.launch();
for (const page of pages) {
  for (const { scheme, nom: nomScheme } of schemes) {
    for (const { w, h, nom } of tailles) {
      const context = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme });
      const p = await context.newPage();
      await p.goto(base + page, { waitUntil: 'networkidle' });
      await p.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
      await p.waitForTimeout(300);
      const slug = page.replace(/\//g, '').replace(/^\//, '') || 'accueil';
      const fichier = `design/captures/relais-${slug}-${nomScheme}-${nom}.png`;
      await p.screenshot({ path: fichier, fullPage: true });
      console.log(fichier);
      await context.close();
    }
  }
}
await browser.close();
