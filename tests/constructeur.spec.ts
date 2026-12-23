import { expect, test } from '@playwright/test';

test.describe('constructeur de pipeline', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('la page GitHub Actions sert l’exemple sans JavaScript', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/github-actions/');
    await expect(page.locator('h1')).toHaveText('Constructeur de pipeline');
    await expect(page.locator('article')).toContainText('Comprendre');
    await context.close();
  });

  test('le code initial correspond au modèle Node complet (GitHub)', async ({ page }) => {
    await page.goto('/github-actions/');
    await expect(page.locator('[data-code] code')).toContainText('actions/checkout@3d3c42e5');
    await expect(page.locator('[data-code] code')).toContainText('needs:');
    for (const job of ['lint', 'tests', 'gitleaks', 'trivy', 'semgrep', 'hadolint', 'codeql']) {
      await expect(page.locator('[data-code] code')).toContainText(`- ${job}`);
    }
  });

  test('ajouter un security gate crée un job de plus', async ({ page }) => {
    await page.goto('/github-actions/');
    // Retirer gitleaks, puis le ré-ajouter depuis la palette.
    await page.locator('[data-code] button[data-action="copier"]').click(); // stabilise
    const avant = await page.locator('[data-schema] .node.gate').count();
    await page.locator('[data-palette] button[data-id="gitleaks"]').click();
    await expect(page.locator('[data-schema] .node.gate')).toHaveCount(avant + 1);
  });

  test('régler la gravité de Trivy puis annuler rétablit le code', async ({ page }) => {
    await page.goto('/github-actions/');
    await page.locator('[data-schema] button[data-id="trivy"]').click();
    await expect(page.locator('[data-options] form')).toBeVisible();
    const avant = await page.locator('[data-code] code').innerText();
    await page.locator('[data-options] select[name="gravite"]').selectOption('CRITICAL');
    await page.locator('[data-options] button[type="submit"]').click();
    await expect(page.locator('[data-code] code')).toContainText('--severity CRITICAL');
    await page.locator('[data-schema] button[data-id="trivy"]').click();
    await page.locator('[data-options] button[data-action="annuler-options"]').click();
    await expect(page.locator('[data-code] code')).toHaveText(avant);
  });

  test('copier le code passe par l’API presse-papiers', async ({ page }) => {
    await page.goto('/github-actions/');
    await page.locator('[data-code] button[data-action="copier"]').click();
    await expect(page.locator('[data-code] button[data-action="copier"] span')).toHaveText('Copié');
  });

  test('GitLab : CodeQL est désactivé et remplacé par Semgrep', async ({ page }) => {
    await page.goto('/gitlab-ci/');
    const codeql = page.locator('[data-palette] button[data-id="codeql"]');
    await expect(codeql).toBeDisabled();
    await expect(codeql).toHaveAttribute('title', /Semgrep/);
    await expect(page.locator('[data-code] code')).not.toContainText('codeql');
  });

  test('GitLab : le job image devient container-image', async ({ page }) => {
    await page.goto('/gitlab-ci/');
    await expect(page.locator('[data-code] code')).toContainText('container-image:');
  });

  test('360 px : quatre onglets et tout le parcours aux boutons', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/github-actions/');
    await expect(page.locator('.tabs a')).toHaveCount(4);
    await page.locator('[data-palette] button[data-id="hadolint"]').click();
    await expect(page.locator('[data-annonce]')).toHaveText(/ajouté/);
    const annonce = page.locator('[data-annonce]');
    await expect(annonce).toHaveAttribute('aria-live', 'polite');
  });
});
