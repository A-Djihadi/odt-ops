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

test('accueil : carte « Construire un pipeline » et exemples à droite de chaque ligne', async ({ page }) => {
  await page.goto('/');
  const feature = page.locator('.directory .feature');
  await expect(feature).toHaveCount(1);
  await expect(feature).toHaveAttribute('href', '/github-actions/');
  await expect(feature).toContainText('Construire un pipeline');
  await expect(feature).toContainText('GitHub Actions');
  await expect(feature).toContainText('GitLab CI');
  // Les exemples à droite de chaque ligne d'outil.
  await expect(page.locator('.directory .row', { hasText: 'Cron expliqué' })).toContainText('30 8 * * 1-5');
  await expect(page.locator('.directory .row', { hasText: 'Calculateur CIDR' })).toContainText('192.168.1.0/24');
  await expect(page.locator('.directory .row', { hasText: 'Décodeur JWT' })).toContainText('Signature non vérifiée');
  // Le constructeur figure aussi dans la famille Automatisation.
  await expect(page.locator('.directory .row', { hasText: 'Constructeur de pipeline' })).toHaveCount(1);
});

test('accueil : la recherche trouve le constructeur', async ({ page }) => {
  await page.goto('/');
  for (const q of ['pipeline', 'GitHub Actions', 'GitLab CI']) {
    await page.fill('.search input', q);
    await expect(page.locator('.directory .feature')).toBeVisible();
    await expect(page.locator('.directory .row', { hasText: 'Constructeur de pipeline' })).toBeVisible();
  }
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
  // L'e-mail de l'éditeur et le téléphone de l'hébergeur sont affichés.
  await page.goto('/mentions-legales/');
  await expect(page.locator('main')).toContainText('djihadi.ahamdy@gmail.com');
  await expect(page.locator('main')).toContainText('+33 9 72 10 10 07');
});
