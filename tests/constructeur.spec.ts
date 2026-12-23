import { expect, test } from '@playwright/test';

test.describe('constructeur de pipeline', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('la page GitHub Actions sert le titre et la FAQ sans JavaScript', async ({ browser }) => {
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
    for (const job of ['lint', 'tests', 'gitleaks', 'trivy', 'build', 'image', 'deploy']) {
      await expect(page.locator('[data-code] code')).toContainText(job);
    }
  });

  test('ajouter un security gate crée un job de plus', async ({ page }) => {
    await page.goto('/github-actions/');
    const avant = await page.locator('[data-schema] .node.gate').count();
    await page.locator('[data-palette] details.gate summary').click();
    await page.locator('[data-palette] details.gate button[data-id="semgrep"]').click();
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
    await page.locator('[data-palette] details.gate summary').click();
    const codeql = page.locator('[data-palette] details.gate button[data-id="codeql"]');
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
    await page.locator('.tabs a[href="#palette"]').click();
    await page.locator('[data-palette] details.gate summary').click();
    await page.locator('[data-palette] details.gate button[data-id="hadolint"]').click();
    await expect(page.locator('[data-annonce]')).toHaveText(/ajouté/);
    const annonce = page.locator('[data-annonce]');
    await expect(annonce).toHaveAttribute('aria-live', 'polite');
  });

  test('1440 px : les trois panneaux et la première ligne du code sont visibles sans défilement', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/github-actions/');
    for (const sel of ['#palette', '#schema', '#code']) {
      await expect(page.locator(sel)).toBeVisible();
    }
    const premiereLigne = page.locator('#code pre span').first();
    const boite = await premiereLigne.boundingBox();
    expect(boite).not.toBeNull();
    expect(boite!.y).toBeGreaterThanOrEqual(0);
    expect(boite!.y + boite!.height).toBeLessThanOrEqual(900);
    const deborde = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(deborde).toBe(false);
  });

  test('390 px : aucun élément de l’en-tête ne se chevauche', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/github-actions/');
    const elements = page.locator('header a, header small');
    const n = await elements.count();
    const rects: ({ x: number; y: number; width: number; height: number } | null)[] = [];
    for (let i = 0; i < n; i++) rects.push(await elements.nth(i).boundingBox());
    const visibles = rects.filter((r): r is { x: number; y: number; width: number; height: number } => r !== null);
    for (let i = 0; i < visibles.length; i++) {
      for (let j = i + 1; j < visibles.length; j++) {
        const a = visibles[i];
        const b = visibles[j];
        const chevauche = a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
        expect(chevauche).toBe(false);
      }
    }
  });
});
