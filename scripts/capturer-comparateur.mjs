// Captures WebKit du comparateur, 390 et 1440 px, clair et sombre, premier
// écran et page entière : à comparer avec design/captures/lot2/comparateur-*.
import { webkit } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:8080';
const DOSSIER = process.env.DOSSIER ?? 'design/captures/lot2/pr-comparateur';
mkdirSync(DOSSIER, { recursive: true });

const navigateur = await webkit.launch();
for (const theme of ['light', 'dark']) {
  for (const largeur of [390, 1440]) {
    const page = await navigateur.newPage({
      viewport: { width: largeur, height: largeur === 390 ? 844 : 900 },
      deviceScaleFactor: 2,
      colorScheme: theme,
    });
    await page.goto(`${BASE}/outils/comparateur-textes/`);
    await page.evaluate(() => document.fonts.ready);
    const finir = () => page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
    await finir();
    await page.screenshot({ path: `${DOSSIER}/comparateur-${theme}-${largeur}.png` });
    await page.screenshot({ path: `${DOSSIER}/comparateur-${theme}-${largeur}-complet.png`, fullPage: true });
    // États : fichier chargé, YAML illisible d'un côté, vue par mot.
    await page.locator('[data-depot="avant"] input[type="file"]').setInputFiles({
      name: 'avant.yaml',
      mimeType: 'application/yaml',
      buffer: Buffer.from('apiVersion: apps/v1\nkind: Deployment\nmetadata: {name: my-app}\nspec:\n  replicas: 2\n'),
    });
    await page.fill('textarea[name="apres"]', 'apiVersion: apps/v1\nkind: Deployment\nmetadata: {name: my-app}\nspec:\n replicas: 3\n  paused: true\n');
    await page.waitForSelector('#erreur-apres:not([hidden])');
    await finir();
    await page.screenshot({ path: `${DOSSIER}/comparateur-erreur-${theme}-${largeur}.png` });
    await page.fill('textarea[name="apres"]', 'apiVersion: apps/v1\nkind: Deployment\nmetadata: {name: my-app}\nspec:\n  replicas: 3\n');
    await page.getByRole('button', { name: 'Par mot' }).click();
    await finir();
    await page.screenshot({ path: `${DOSSIER}/comparateur-fichier-mot-${theme}-${largeur}.png` });
    await page.close();
  }
}
await navigateur.close();
console.log('captures dans', DOSSIER);
