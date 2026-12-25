import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

// Test permanent de couverture des polices (v1.1). Chaque caractère rendu par
// une page (texte généré par JavaScript inclus) doit exister dans le cmap de la
// police qui l'affiche : JetBrains Mono pour le code (code/samp/pre/input),
// ODT Sans (Lato renommé) pour le reste. Le cmap est lu depuis le manifeste
// généré par scripts/fonts-cmap.py (aucun Python requis en CI).
const cmap = JSON.parse(readFileSync(resolve('design/fonts/cmap.json'), 'utf8')) as Record<string, number[]>;
const jbm = new Set(cmap['JetBrainsMono-Regular.woff2']);
const odt = new Set([...cmap['ODTSans-Regular.woff2'], ...cmap['ODTSans-Bold.woff2']]);
const union = new Set([...jbm, ...odt]);

async function urlsSitemap(page: import('@playwright/test').Page): Promise<string[]> {
  const res = await page.request.get('/sitemap.xml');
  const xml = await res.text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
}

function codepoints(s: string): number[] {
  return [...new Set([...s].map((c) => c.codePointAt(0)!))].filter((c) => c >= 32);
}

test('chaque caractère rendu est couvert par la police qui l’affiche', async ({ page }) => {
  const urls = await urlsSitemap(page);
  expect(urls.length).toBeGreaterThan(0);
  for (const url of urls) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    // Tout le texte visible (le rendu dynamique remplace les nœuds du build).
    const corps = await page.evaluate(() => document.body.textContent ?? '');
    const mono = await page.evaluate(() =>
      [...document.querySelectorAll('code, samp, pre, input')]
        .map((el) => (el instanceof HTMLInputElement ? el.value : el.textContent ?? ''))
        .join(''),
    );
    const tous = codepoints(corps);
    const monoCps = codepoints(mono);

    // 1. Aucun caractère hors de l'union des deux familles (tofu/carré).
    const tofu = tous.filter((c) => !union.has(c));
    expect(tofu.map((c) => `U+${c.toString(16).toUpperCase()}`), `caractères sans police sur ${url}`).toEqual([]);
    // 2. Le code n'utilise que des caractères couverts par JetBrains Mono.
    const monoManquant = monoCps.filter((c) => !jbm.has(c));
    expect(monoManquant.map((c) => `U+${c.toString(16).toUpperCase()}`), `caractère mono hors JetBrains Mono sur ${url}`).toEqual([]);
    // 3. Ce qui n'est pas dans JetBrains Mono doit être dans ODT Sans.
    const orphelins = tous.filter((c) => !jbm.has(c) && !odt.has(c));
    expect(orphelins.map((c) => `U+${c.toString(16).toUpperCase()}`), `caractère hors ODT Sans sur ${url}`).toEqual([]);
  }
});
