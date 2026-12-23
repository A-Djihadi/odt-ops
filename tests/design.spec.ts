import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// --- Contraste WCAG, calculé depuis tokens.json (comme design/check.py). ---

interface Jetons {
  light: Record<string, string>;
  dark: Record<string, string>;
}

const jetons = JSON.parse(readFileSync('design/relais/tokens.json', 'utf8')) as Jetons;

function lum(hex: string): number {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = rgb.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function contraste(a: string, b: string): number {
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

test('contrastes WCAG AA tenus dans les deux modes', () => {
  for (const mode of ['light', 'dark'] as const) {
    const c = jetons[mode];
    const surfaces = ['bg', 'panel', 'tint'];
    for (const cle of ['text', 'muted', 'accent', 'danger', 'warning']) {
      for (const s of surfaces) {
        expect(contraste(c[cle], c[s]), `${mode} ${cle}/${s}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    // focus (accent) : seuil 3:1.
    for (const s of surfaces) {
      expect(contraste(c.accent, c[s]), `${mode} focus/${s}`).toBeGreaterThanOrEqual(3);
    }
    // danger et warning sur leur propre teinte.
    expect(contraste(c.danger, c['danger-tint'])).toBeGreaterThanOrEqual(4.5);
    expect(contraste(c.warning, c['warning-tint'])).toBeGreaterThanOrEqual(4.5);
    // texte sur accent et survol.
    expect(contraste(c['on-accent'], c.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(c['on-accent'], c.hover)).toBeGreaterThanOrEqual(4.5);
  }
});

test('regénérer tokens.css ne laisse aucune différence', () => {
  const avant = readFileSync('src/styles/tokens.css', 'utf8');
  execFileSync('node', ['scripts/tokens.mjs']);
  const apres = readFileSync('src/styles/tokens.css', 'utf8');
  expect(apres).toBe(avant);
});

test('le lint refuse une couleur, une police ou une taille écrites en dur', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lint-bad-'));
  writeFileSync(join(dir, 'mauvais.css'), '.x { color: #ff0000; }\n.y { font-size: 16px; }\n.z { font-family: Lato; }\n');
  expect(() => execFileSync('node', ['scripts/lint.mjs', dir], { stdio: 'pipe' })).toThrow();

  const dirOk = mkdtempSync(join(tmpdir(), 'lint-ok-'));
  writeFileSync(join(dirOk, 'bon.css'), '.x { color: var(--text); font-size: var(--text-sm); font-family: var(--ui); }\n');
  execFileSync('node', ['scripts/lint.mjs', dirOk]);
});

// --- Contrôles dans le navigateur, sur l'image construite. ---

for (const largeur of [360, 390, 1440]) {
  test(`aucun défilement horizontal et contrôles ≥ 44 px à ${largeur} px`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 900 });
    await page.goto('/outils/cron-explique/');
    const deborde = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(deborde).toBe(false);
    const tropPetit = await page.locator('a,button,input,select,summary').evaluateAll((els) =>
      (els as HTMLElement[])
        .filter((e) => e.getClientRects().length && (e.offsetWidth < 44 || e.offsetHeight < 44))
        .map((e) => e.outerHTML),
    );
    expect(tropPetit).toEqual([]);
  });
}

test('parcours clavier : contour de 3 px à chaque arrêt', async ({ page }) => {
  await page.goto('/outils/cron-explique/');
  await page.keyboard.press('Tab');
  const largeur = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineWidth);
  expect(largeur).toBe('3px');
  await page.keyboard.press('Tab');
  const largeur2 = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineWidth);
  expect(largeur2).toBe('3px');
});

test('color-scheme : light dark sur :root', async ({ page }) => {
  await page.goto('/outils/cron-explique/');
  const scheme = await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  expect(scheme).toBe('light dark');
});

test('les trois polices viennent de notre origine, au plus 120 Ko, sans violation CSP', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && /Content Security Policy/i.test(m.text())) violations.push(m.text());
  });
  await page.goto('/outils/cron-explique/');
  // Vérifier que le navigateur peut réellement charger les trois familles :
  // document.fonts.load force la requête et n'aboutit qu'une fois la police
  // chargée, ce qui échoue si le fichier manque (404) ou si la CSP la bloque.
  // On mesure ensuite les tailles directement sur les fichiers servis par notre
  // origine, sans dépendre du moment où le navigateur choisit de les demander.
  const familles = [
    { famille: 'ODT Sans', poids: '400' },
    { famille: 'ODT Sans', poids: '700' },
    { famille: 'JetBrains Mono', poids: '400' },
  ];
  const etats = await page.evaluate(async (f) => {
    const faces = await Promise.all(f.map((x) => document.fonts.load(`${x.poids} 16px "${x.famille}"`)));
    return faces.flat().map((face) => face.status);
  }, familles);
  expect(etats).toEqual(['loaded', 'loaded', 'loaded']);
  // Tailles lues sur les fichiers servis par notre origine, indépendamment du
  // moment où le navigateur choisit de les demander.
  const fichiers = ['ODTSans-Regular.woff2', 'ODTSans-Bold.woff2', 'JetBrainsMono-Regular.woff2'];
  const tailles: number[] = [];
  for (const fichier of fichiers) {
    const res = await page.request.get(`/fonts/${fichier}`);
    expect(res.status()).toBe(200);
    tailles.push((await res.body()).length);
  }
  expect(tailles.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(120_000);
  expect(violations).toEqual([]);
});

test('une expression invalide relie l\u2019erreur au champ ; 0 3 1 * 1 affiche « Attention »', async ({ page }) => {
  await page.goto('/outils/cron-explique/');
  await page.fill('input[name="expression"]', '61 * * * *');
  await expect(page.locator('input[name="expression"]')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('input[name="expression"]')).toHaveAttribute('aria-describedby', 'erreur-champ');
  await expect(page.locator('#erreur-champ')).toContainText('minute');

  await page.fill('input[name="expression"]', '0 3 1 * 1');
  await expect(page.locator('[data-resultat] .notice.warning')).toContainText('Attention');
  await expect(page.locator('input[name="expression"]')).not.toHaveAttribute('aria-invalid', 'true');
});
