// Mesures Lighthouse (ADR-0012) : mobile, médiane de 3 passages par URL.
// Rapports JSON et HTML dans reports/lighthouse/.
import lighthouse from 'lighthouse';
import { launch } from 'chrome-launcher';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.BASE_URL ?? 'http://localhost:8080';
const CHROME = process.env.CHROME_PATH;

if (!CHROME) {
  console.error('CHROME_PATH manquant : pointe vers un exécutable Chromium.');
  process.exit(1);
}

const urls = [`${BASE}/`, `${BASE}/outils/cron-explique/`];
const outDir = resolve(root, 'reports/lighthouse');
mkdirSync(outDir, { recursive: true });

function score(lhr, categorie) {
  return lhr.categories[categorie]?.score ?? 0;
}

const chrome = await launch({
  chromePath: CHROME,
  chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'],
});

const resultats = [];
try {
  for (const url of urls) {
    const slug = url === `${BASE}/` ? 'accueil' : 'outil';
    const passes = [];
    for (let i = 0; i < 3; i++) {
      const res = await lighthouse(url, {
        port: chrome.port,
        output: 'json',
        logLevel: 'error',
        onlyCategories: ['performance', 'accessibility', 'seo', 'best-practices'],
        formFactor: 'mobile',
        screenEmulation: {
          mobile: true,
          width: 360,
          height: 800,
          deviceScaleFactor: 2,
          disabled: false,
        },
      });
      passes.push(JSON.parse(res.report));
    }
    passes.sort((a, b) => score(a, 'performance') - score(b, 'performance'));
    const median = passes[1]; // médiane sur la performance
    const chemin = resolve(outDir, `${slug}.json`);
    writeFileSync(chemin, JSON.stringify(median, null, 2));
    const resume = {
      url,
      performance: Math.round(score(median, 'performance') * 100),
      accessibility: Math.round(score(median, 'accessibility') * 100),
      seo: Math.round(score(median, 'seo') * 100),
      'best-practices': Math.round(score(median, 'best-practices') * 100),
      lcp: median.audits['largest-contentful-paint']?.numericValue,
      cls: median.audits['cumulative-layout-shift']?.numericValue,
    };
    resultats.push(resume);
    console.log(JSON.stringify(resume));
  }
} finally {
  await chrome.kill();
}
