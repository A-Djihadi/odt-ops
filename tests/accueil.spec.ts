import { expect, test } from '@playwright/test';

// Pied de page et accueil face à la maquette Relais (design/relais/accueil.html).
// Le pied de page ne doit jamais afficher un séparateur « · » en début ou fin
// de ligne (pseudo-élément compris), et l'accueil doit laisser au moins 16 px
// entre le champ de recherche et l'élément qui suit.

for (const largeur of [320, 390, 768, 1440]) {
  test(`pied de page : aucun « · » en début ou fin de ligne à ${largeur} px`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 900 });
    await page.goto('/outils/cron-explique/');
    await page.waitForLoadState('networkidle');
    const defaut = await page.evaluate(() => {
      const footer = document.querySelector('footer');
      if (!footer) return { cas: 'aucun pied de page' };
      const enfants = [...footer.children].filter((e) => e.getClientRects().length > 0);
      // Aucun pseudo-élément « · » (avant ou après) sur un élément du pied.
      for (const el of enfants) {
        for (const pseudo of ['::before', '::after'] as const) {
          const c = getComputedStyle(el, pseudo).content;
          if (c !== 'none' && c !== 'normal' && c.includes('·')) {
            return { cas: `pseudo-élément ${pseudo}`, texte: el.textContent };
          }
        }
      }
      // Aucune ligne visuelle ne commence ni ne finit par « · ».
      const parHaut = new Map<number, Element[]>();
      for (const el of enfants) {
        const haut = Math.round(el.getBoundingClientRect().top);
        const groupe = parHaut.get(haut) ?? [];
        groupe.push(el);
        parHaut.set(haut, groupe);
      }
      for (const els of parHaut.values()) {
        els.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
        const debut = (els[0].textContent ?? '').trim();
        const fin = (els[els.length - 1].textContent ?? '').trim();
        if (debut.startsWith('·') || fin.endsWith('·')) {
          return { cas: 'ligne', debut, fin };
        }
      }
      return null;
    });
    expect(defaut).toBeNull();
  });
}

test('accueil 1440 px : recherche à droite du titre, même ligne, ≥ 16 px avant la carte', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const intro = await page.locator('.intro').boundingBox();
  const recherche = await page.locator('.search').boundingBox();
  expect(intro).not.toBeNull();
  expect(recherche).not.toBeNull();
  // Même ligne : les deux blocs se recouvrent verticalement.
  expect(recherche!.y, 'recherche sous le titre').toBeLessThan(intro!.y + intro!.height);
  expect(recherche!.y + recherche!.height).toBeGreaterThan(intro!.y);
  // La recherche est à droite du bloc de titre.
  expect(recherche!.x).toBeGreaterThanOrEqual(intro!.x + intro!.width);
  // ≥ 16 px entre le bas du champ de recherche et l'élément suivant.
  const champ = await page.locator('.search input').boundingBox();
  const directory = await page.locator('.directory').boundingBox();
  expect(directory!.y - (champ!.y + champ!.height)).toBeGreaterThanOrEqual(16);
});

test('accueil 390 px : ≥ 16 px entre le champ de recherche et « Catégories »', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const champ = await page.locator('.search input').boundingBox();
  const directory = await page.locator('.directory').boundingBox();
  expect(champ).not.toBeNull();
  expect(directory).not.toBeNull();
  expect(directory!.y - (champ!.y + champ!.height)).toBeGreaterThanOrEqual(16);
});
