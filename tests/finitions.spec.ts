import { expect, test } from '@playwright/test';

// Finitions du constructeur relevées sur la PR #19 (ticket 14, point 8) :
// aucun accent grave visible, la question camelCase n'existe que sur les pages
// Jenkins, l'onglet de fichier est aligné sur le nom de fichier, et l'accueil
// écrit « GitHub, GitLab, Azure, Jenkins ».

const PAGES = ['/', '/github-actions/', '/gitlab-ci/', '/azure-pipelines/', '/jenkins/', '/jenkins-shared-library/', '/outils/validateur-yaml/', '/outils/comparateur-textes/'];

test('aucun accent grave visible sur aucune page', async ({ page }) => {
  for (const url of PAGES) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    const corps = await page.locator('main').textContent();
    expect(corps, `accent grave visible sur ${url}`).not.toContain('`');
  }
});

test('la question camelCase n’apparaît que sur /jenkins/ et /jenkins-shared-library/', async ({ page }) => {
  for (const url of ['/github-actions/', '/gitlab-ci/', '/azure-pipelines/']) {
    await page.goto(url);
    await expect(page.locator('article')).not.toContainText('camelCase');
    const jsonLd = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(jsonLd.join(''), `camelCase dans le JSON-LD de ${url}`).not.toContain('camelCase');
  }
  for (const url of ['/jenkins/', '/jenkins-shared-library/']) {
    await page.goto(url);
    await expect(page.locator('article')).toContainText('camelCase');
  }
});

test('l’onglet vars/mySharedLibrary.groovy est aligné sur le nom de fichier', async ({ page }) => {
  await page.goto('/jenkins-shared-library/');
  const onglet = await page.locator('[data-code] [data-fichiers] button').first().boundingBox();
  const nom = await page.locator('[data-code] .bar strong').boundingBox();
  expect(onglet).not.toBeNull();
  expect(nom).not.toBeNull();
  // Même bord gauche que le nom de fichier dans la barre de code.
  expect(Math.abs(onglet!.x - nom!.x)).toBeLessThanOrEqual(1);
});

test('accueil : « GitHub, GitLab, Azure, Jenkins »', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.feature')).toContainText('GitHub, GitLab, Azure, Jenkins');
  await expect(page.locator('.feature')).not.toContainText('GitHub Actions ·');
});
