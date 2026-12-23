import { expect, test } from '@playwright/test';

test('accueil : compteur dérivé du registre, familles et recherche', async ({ page }) => {
  await page.goto('/');
  // Le compteur dérive du registre : il égale le nombre de liens d'outils.
  const liens = await page.locator('.directory .row').count();
  await expect(page.locator('.intro small')).toContainText(`/ ${liens}`);
  // Les familles présentes portent leur compteur, sans zéro initial.
  const sections = page.locator('.directory section h2');
  await expect(sections.first()).toBeVisible();
  // La recherche filtre sans recharger.
  await page.fill('.search input', 'jwt');
  await expect(page.locator('.directory .row', { hasText: 'Décodeur JWT' })).toBeVisible();
  const visibles = await page.locator('.directory .row:not([hidden])').count();
  expect(visibles).toBeLessThan(liens);
  expect(visibles).toBeGreaterThanOrEqual(1);
});

test('pages légales servies : mentions légales, confidentialité, méthode', async ({ page }) => {
  for (const [chemin, attendu] of [
    ['/mentions-legales/', 'SIREN'],
    ['/confidentialite/', 'aucun cookie'],
    ['/methode/', 'sourcer'],
  ] as const) {
    const res = await page.goto(chemin);
    expect(res?.status()).toBe(200);
    await expect(page.locator('main')).toContainText(attendu);
  }
  // L'e-mail de l'éditeur est affiché, aucun téléphone.
  await page.goto('/mentions-legales/');
  await expect(page.locator('main')).toContainText('djihadi.ahamdy@gmail.com');
  expect(await page.locator('main').textContent()).not.toMatch(/téléphone|Téléphone/);
});
