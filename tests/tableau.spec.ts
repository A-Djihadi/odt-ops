import { expect, test, type Locator, type Page } from '@playwright/test';

// Les cellules d'une ligne de tableau (valeur, libellé, explication) ne doivent
// jamais se recouvrir : leurs rectangles — nœuds texte compris, mesurés via
// Range.getBoundingClientRect() — sont séparés d'au moins 8 px quand ils sont
// sur la même ligne, et la page ne défile jamais horizontalement.

interface Cellule {
  texte: string;
  gauche: number;
  haut: number;
  droite: number;
  bas: number;
}

// Rectangles des cellules de chaque ligne, mesurés en une seule passe (atomique)
// pour ne pas courir après un re-rendu du worker. Les nœuds texte sont mesurés
// via un Range, les éléments (code, samp) via un Range sur leur contenu, pour
// capter le débordement du texte au-delà de la boîte.
async function verifierLignes(lignes: Locator): Promise<void> {
  const toutes = await lignes.evaluateAll((rows) => {
    const collecter = (row: ChildNode): Cellule[] => {
      const rects: Cellule[] = [];
      for (const enfant of Array.from(row.childNodes)) {
        let texte = '';
        let rect: DOMRect | null = null;
        if (enfant.nodeType === Node.TEXT_NODE) {
          texte = enfant.textContent ?? '';
          if (!texte.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(enfant);
          rect = range.getBoundingClientRect();
        } else if (enfant.nodeType === Node.ELEMENT_NODE) {
          texte = (enfant as HTMLElement).textContent ?? '';
          const range = document.createRange();
          range.selectNodeContents(enfant);
          rect = range.getBoundingClientRect();
        }
        if (!rect || (rect.width === 0 && rect.height === 0)) continue;
        rects.push({
          texte: texte.trim(),
          gauche: rect.left,
          haut: rect.top,
          droite: rect.right,
          bas: rect.bottom,
        });
      }
      return rects;
    };
    return rows.map((row) => collecter(row));
  });

  expect(toutes.length).toBeGreaterThan(0);
  for (let i = 0; i < toutes.length; i++) {
    const rects = toutes[i];
    expect(rects.length, `ligne ${i} : au moins deux cellules`).toBeGreaterThanOrEqual(2);
    for (let a = 0; a < rects.length; a++) {
      for (let b = a + 1; b < rects.length; b++) {
        const x = rects[a];
        const y = rects[b];
        const chevaucheX = x.gauche < y.droite && x.droite > y.gauche;
        const chevaucheY = x.haut < y.bas && x.bas > y.haut;
        const chevauche = chevaucheX && chevaucheY;
        expect(
          chevauche,
          `chevauchement entre « ${x.texte} » et « ${y.texte} » (ligne ${i})`,
        ).toBe(false);
        if (chevaucheY) {
          const ecart = Math.max(x.gauche, y.gauche) - Math.min(x.droite, y.droite);
          expect(
            ecart,
            `écart de ${ecart.toFixed(1)} px (< 8) entre « ${x.texte} » et « ${y.texte} » (ligne ${i})`,
          ).toBeGreaterThanOrEqual(8);
        }
      }
    }
  }
}

async function verifierPasDeDefilement(page: Page): Promise<void> {
  const deborde = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(deborde).toBe(false);
}

const section = (page: Page, titre: string): Locator =>
  page.locator('section', { has: page.locator('h2', { hasText: titre }) });

function b64url(s: string): string {
  return Buffer.from(s, 'utf8').toString('base64url');
}

const JETON_EXEMPLE = `${b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${b64url(
  JSON.stringify({ sub: '1234567890', nom: 'Exemple', iat: 1767000000 }),
)}.signature-test`;

const EXPRESSIONS = ['30 8 * * 1-5', '0,10,20,30,40,50 8-18 1,15 * 1-5', '*/15 * * * *'];

for (const largeur of [390, 1440]) {
  test.describe(`tableau sans chevauchement à ${largeur} px`, () => {
    test(`cron — Les cinq champs : aucune cellule ne se recouvre`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 900 });
      await page.goto('/outils/cron-explique/');
      await page.waitForLoadState('networkidle');
      const lignes = section(page, 'Les cinq champs').locator('.row');
      await expect(lignes).toHaveCount(5);
      // Laisser le worker terminer son rendu initial (remplace le HTML serveur).
      await page.waitForTimeout(250);
      // L'exemple par défaut (30 8 * * 1-5) est rendu au build.
      await verifierLignes(lignes);
      await verifierPasDeDefilement(page);
      // Les valeurs longues : la colonne s'agrandit, le texte passe à la ligne.
      for (const expr of EXPRESSIONS.slice(1)) {
        await page.fill('input[name="expression"]', expr);
        await expect(page.locator('[data-resultat]')).toContainText(expr.split(' ')[0]);
        await verifierLignes(lignes);
        await verifierPasDeDefilement(page);
      }
    });

    test(`cidr — exemple par défaut : aucune cellule ne se recouvre`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 900 });
      await page.goto('/outils/calculateur-cidr/');
      await page.waitForLoadState('networkidle');
      const lignes = page.locator('.row');
      await expect(lignes.first()).toBeVisible();
      await page.waitForTimeout(250);
      await verifierLignes(lignes);
      await verifierPasDeDefilement(page);
    });

    test(`jwt — jeton décodé : aucun débordement`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 900 });
      await page.goto('/outils/decodeur-jwt/');
      await page.fill('input[name="jeton"]', JETON_EXEMPLE);
      await expect(page.locator('[data-resultat]')).toContainText('nom');
      // Le décodeur ne produit aucun tableau à lignes : le JSON tient dans un
      // bloc <pre> avec défilement interne, sans chevauchement ni défilement
      // horizontal de la page.
      const lignes = page.locator('.row');
      if ((await lignes.count()) > 0) await verifierLignes(lignes);
      await verifierPasDeDefilement(page);
    });
  });
}

test('cron — une valeur courte comme 8-18 ne se coupe pas sur deux lignes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/outils/cron-explique/');
  await page.fill('input[name="expression"]', '15 8-18 * * *');
  await expect(page.locator('[data-resultat]')).toContainText('8-18');
  await page.waitForTimeout(250);
  const nombreDeLignes = await page.evaluate(() => {
    const code = [...document.querySelectorAll('.row code')].find((c) => c.textContent === '8-18');
    if (!code) return -1;
    const range = document.createRange();
    range.selectNodeContents(code);
    const rects = [...range.getClientRects()];
    return new Set(rects.map((r) => Math.round(r.top))).size;
  });
  expect(nombreDeLignes).toBe(1);
});
