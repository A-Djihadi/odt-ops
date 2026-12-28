// Mesure de bout en bout du visualiseur d'infra (saisie → schéma affiché),
// dans Chromium et WebKit : 300 ressources réelles (microservices-demo
// répété sous d'autres noms) et un fichier proche de 1 Mo (ConfigMaps
// volumineuses). Usage : BASE_URL=http://127.0.0.1:8080 node scripts/mesurer-infra.mjs
import { chromium, webkit } from '@playwright/test';
import { readFileSync } from 'node:fs';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:8080';
const demo = readFileSync('src/outils/visualiseur-infra/fixtures/microservices-demo.yaml', 'utf8');

function trois_cents() {
  // 35 ressources par copie : 8 copies et 20 ressources de plus = 300.
  const copies = [];
  for (let i = 0; i < 8; i++) copies.push(demo.replaceAll(/name: ([a-z-]+)/g, `name: $1-${i}`).replaceAll(/app: ([a-z-]+)/g, `app: $1-${i}`));
  for (let i = 0; i < 20; i++) copies.push(`---\napiVersion: v1\nkind: ConfigMap\nmetadata: {name: extra-${i}}\n`);
  return copies.join('\n---\n');
}

function presque_un_mo() {
  const docs = [demo];
  const ligne = 'x'.repeat(100);
  for (let i = 0; docs.join('\n---\n').length < 990_000; i++) {
    docs.push(`apiVersion: v1\nkind: ConfigMap\nmetadata: {name: donnees-${i}}\ndata:\n${Array.from({ length: 90 }, (_, j) => `  k${j}: ${ligne}`).join('\n')}`);
  }
  return docs.join('\n---\n');
}

const cas = { '300 ressources': trois_cents(), 'près de 1 Mo': presque_un_mo() };
for (const [nom, moteur] of [['chromium', chromium], ['webkit', webkit]]) {
  const navigateur = await moteur.launch();
  const page = await navigateur.newPage();
  await page.goto(`${BASE}/outils/visualiseur-infra/`);
  for (const [libelle, texte] of Object.entries(cas)) {
    const octets = Buffer.byteLength(texte);
    const ms = await page.evaluate(async (t) => {
      const champ = document.querySelector('textarea[name="manifest"]');
      const resultat = document.querySelector('[data-resultat]');
      const t0 = performance.now();
      champ.value = t;
      champ.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((ok) => {
        const fin = () => (resultat.dataset.calcul === undefined ? ok() : requestAnimationFrame(fin));
        requestAnimationFrame(fin);
      });
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      return performance.now() - t0;
    }, texte);
    const titre = await page.locator('[data-resultat] .bar strong').first().textContent().catch(() => '?');
    const erreur = await page.locator('#erreur-manifest').textContent();
    console.log(`${nom} | ${libelle} | ${(octets / 1000).toFixed(0)} Ko | ${Math.round(ms)} ms | ${titre} ${erreur ?? ''}`);
  }
  await navigateur.close();
}
