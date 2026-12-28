// Mesure des limites du comparateur dans un vrai navigateur (ticket 9,
// « limites honnêtes »). Deux textes très différents de N octets chacun sont
// posés dans les champs ; on chronomètre jusqu'à l'affichage du résultat.
// Usage : BASE_URL=http://127.0.0.1:8080 node scripts/mesurer-comparateur.mjs
import { chromium, webkit } from '@playwright/test';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:8080';
const TAILLES = (process.env.TAILLES ?? '250000,500000,1000000').split(',').map(Number);

// Générateur pseudo-aléatoire reproductible : chaque côté a ses propres lignes.
function texte(octets, graine, yaml) {
  let x = graine;
  const alea = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
  const mots = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel', 'india', 'juliett'];
  let t = '';
  for (let i = 0; t.length < octets; i++) {
    const n = 3 + Math.floor(alea() * 8);
    const ligne = Array.from({ length: n }, () => mots[Math.floor(alea() * mots.length)] + Math.floor(alea() * 1000)).join(' ');
    t += yaml ? `cle${i}_${graine}: ${ligne}\n` : `${ligne}\n`;
  }
  // Coupe à la dernière ligne entière : une clé YAML tronquée serait illisible.
  const coupe = t.slice(0, octets);
  return yaml ? coupe.slice(0, coupe.lastIndexOf("\n") + 1) : coupe;
}

async function mesurer(moteur, nom, octets, yaml) {
  const navigateur = await moteur.launch();
  const page = await navigateur.newPage();
  await page.goto(`${BASE}/outils/comparateur-textes/`);
  // Chauffe : le Worker est chargé avant la mesure.
  await page.fill('textarea[name="avant"]', 'a: 1');
  await page.waitForSelector('[data-resultat] [data-differences]');
  const a = texte(octets, 7, yaml);
  const b = texte(octets, 99, yaml);
  const ms = await page.evaluate(
    async ([va, vb]) => {
      const zone = document.querySelector('[data-resultat]');
      const avant = document.querySelector('textarea[name="avant"]');
      const apres = document.querySelector('textarea[name="apres"]');
      // Étape précédente de l'utilisateur : l'autre côté est déjà affiché.
      apres.value = vb;
      void apres.offsetHeight;
      const debut = performance.now();
      const fini = new Promise((ok) => {
        new MutationObserver((_, obs) => {
          if (zone.querySelector('[data-differences]') || document.querySelector('[data-erreur]:not([hidden]), [data-erreur-champ]:not([hidden])')) {
            obs.disconnect();
            ok(performance.now() - debut);
          }
        }).observe(zone, { childList: true, subtree: true });
      });
      avant.value = va;
      avant.dispatchEvent(new Event('input', { bubbles: true }));
      return fini;
    },
    [a, b],
  );
  const arret = await page.locator('[data-erreur]:not([hidden]), [data-erreur-champ]:not([hidden])').count();
  await navigateur.close();
  console.log(`${nom}\t${yaml ? 'YAML' : 'texte'}\t${octets}\t${Math.round(ms)} ms${arret ? '\t(arrêt ou erreur)' : ''}`);
}

for (const [nom, moteur] of [['chromium', chromium], ['webkit', webkit]]) {
  for (const n of TAILLES) await mesurer(moteur, nom, n, false);
  await mesurer(moteur, nom, 100_000, true);
}
