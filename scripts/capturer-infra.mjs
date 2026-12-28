// Captures WebKit du visualiseur d'infra, 390 et 1440 px, clair et sombre,
// premier écran et page entière : à comparer avec design/captures/lot2/infra-*.
import { webkit } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:8080';
const DOSSIER = process.env.DOSSIER ?? 'design/captures/lot2/pr-infra';
const THEMES = (process.env.THEMES ?? 'light,dark').split(',');
const LARGEURS = (process.env.LARGEURS ?? '390,1440').split(',').map(Number);
mkdirSync(DOSSIER, { recursive: true });

const navigateur = await webkit.launch();
for (const theme of THEMES) {
  for (const largeur of LARGEURS) {
    const page = await navigateur.newPage({
      viewport: { width: largeur, height: largeur === 390 ? 844 : 900 },
      deviceScaleFactor: 2,
      colorScheme: theme,
    });
    await page.goto(`${BASE}/outils/visualiseur-infra/`);
    await page.evaluate(() => document.fonts.ready);
    const finir = () => page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
    await finir();
    await page.screenshot({ path: `${DOSSIER}/infra-${theme}-${largeur}.png` });
    await page.screenshot({ path: `${DOSSIER}/infra-${theme}-${largeur}-complet.png`, fullPage: true });
    // État : fichier Compose collé, puis erreur Helm (premier écran sur mobile).
    await page.fill('textarea[name="manifest"]', 'services:\n  web:\n    image: nginx\n    ports: ["8080:80"]\n    depends_on: [api]\n    networks: [public, local]\n  api:\n    image: api\n    volumes: ["data:/data"]\n    networks: [local]\nnetworks:\n  public: {}\n  local: {}\nvolumes:\n  data: {}\n');
    await page.waitForSelector('text=Compose. Réseaux');
    await finir();
    await page.screenshot({ path: `${DOSSIER}/infra-compose-${theme}-${largeur}.png` });
    await page.fill('textarea[name="manifest"]', 'image: {{ .Values.image }}\n');
    await page.waitForSelector('#erreur-manifest:not([hidden])');
    await finir();
    await page.screenshot({ path: `${DOSSIER}/infra-erreur-${theme}-${largeur}.png` });
    await page.close();
  }
}
await navigateur.close();
console.log('captures dans', DOSSIER);
