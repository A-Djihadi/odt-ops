import { expect, test } from '@playwright/test';

// WebKit n'autorise pas `clipboard-write` : on ne demande le presse-papiers que
// sur Chromium. La copie reste testée sur les deux moteurs (le bouton bascule
// sur « Copié » quand l'écriture aboutit).
test.beforeEach(async ({ context, browserName }) => {
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  }
});

test.describe('constructeur de pipeline', () => {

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
    const avant = await page.locator('[data-code] code').textContent();
    await page.locator('[data-options] select[name="gravite"]').selectOption('CRITICAL');
    await page.locator('[data-options] button[type="submit"]').click();
    await expect(page.locator('[data-code] code')).toContainText('--severity CRITICAL');
    await page.locator('[data-schema] button[data-id="trivy"]').click();
    await page.locator('[data-options] button[data-action="annuler-options"]').click();
    expect(await page.locator('[data-code] code').textContent()).toBe(avant);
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

test.describe('constructeur de pipeline : Azure Pipelines', () => {

  test('la page Azure Pipelines sert le titre et la FAQ sans JavaScript', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/azure-pipelines/');
    await expect(page.locator('h1')).toHaveText('Constructeur de pipeline');
    await expect(page.locator('article')).toContainText('Comprendre');
    await context.close();
  });

  test('le code initial correspond au modèle Node complet (Azure)', async ({ page }) => {
    await page.goto('/azure-pipelines/');
    await expect(page.locator('[data-code] code')).toContainText('UseNode@1');
    await expect(page.locator('[data-code] code')).toContainText('stages:');
    for (const job of ['lint', 'tests', 'gitleaks', 'trivy', 'build', 'image', 'deploy']) {
      await expect(page.locator('[data-code] code')).toContainText(job);
    }
    // L'approbation devient un job pool: server.
    await expect(page.locator('[data-code] code')).toContainText('ManualValidation@1');
    await expect(page.locator('[data-code] code')).toContainText('pool: server');
  });

  test('changer de cible depuis GitHub Actions mène à Azure Pipelines', async ({ page }) => {
    await page.goto('/github-actions/');
    await page.locator('.top select').selectOption('azure');
    await page.waitForURL('**/azure-pipelines/');
    await expect(page.locator('[data-code] code')).toContainText('UseNode@1');
  });

  test('ajouter un security gate crée un job de plus (Azure)', async ({ page }) => {
    await page.goto('/azure-pipelines/');
    const avant = await page.locator('[data-schema] .node.gate').count();
    await page.locator('[data-palette] details.gate summary').click();
    await page.locator('[data-palette] details.gate button[data-id="semgrep"]').click();
    await expect(page.locator('[data-schema] .node.gate')).toHaveCount(avant + 1);
  });

  test('copier le code passe par l’API presse-papiers (Azure)', async ({ page }) => {
    await page.goto('/azure-pipelines/');
    await page.locator('[data-code] button[data-action="copier"]').click();
    await expect(page.locator('[data-code] button[data-action="copier"] span')).toHaveText('Copié');
  });

  test('télécharger propose azure-pipelines.yml', async ({ page }) => {
    await page.goto('/azure-pipelines/');
    const lien = page.locator('[data-code] a[data-action="telecharger"]');
    await expect(lien).toHaveAttribute('download', 'azure-pipelines.yml');
  });

  test('CodeQL est désactivé sur Azure, Semgrep proposé', async ({ page }) => {
    await page.goto('/azure-pipelines/');
    await page.locator('[data-palette] details.gate summary').click();
    const codeql = page.locator('[data-palette] details.gate button[data-id="codeql"]');
    await expect(codeql).toBeDisabled();
    await expect(codeql).toHaveAttribute('title', /Semgrep/);
  });

  test('390 px et 1440 px : aucun débordement horizontal, code sans défilement à 1440', async ({ page }) => {
    for (const [largeur, hauteur] of [[1440, 900], [390, 844]] as const) {
      await page.setViewportSize({ width: largeur, height: hauteur });
      await page.goto('/azure-pipelines/');
      if (largeur < 800) {
        await page.locator('.tabs a[href="#code"]').click();
        await expect(page.locator('#code')).toBeVisible();
      }
      const deborde = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(deborde).toBe(false);
      const pre = page.locator('#code pre');
      const depasse = await pre.evaluate((n) => n.scrollWidth - n.clientWidth);
      expect(depasse).toBeLessThanOrEqual(1);
      if (largeur >= 1440) {
        const premiere = await page.locator('#code pre span').first().boundingBox();
        expect(premiere).not.toBeNull();
        expect(premiere!.y).toBeGreaterThanOrEqual(0);
        expect(premiere!.y + premiere!.height).toBeLessThanOrEqual(900);
      }
    }
  });
});

test.describe('constructeur de pipeline : Jenkins', () => {
  test('la page Jenkins sert le titre et le Jenkinsfile', async ({ page }) => {
    await page.goto('/jenkins/');
    await expect(page.locator('h1')).toHaveText('Constructeur de pipeline');
    await expect(page.locator('[data-code] code')).toContainText('pipeline {');
    await expect(page.locator('[data-code] code')).toContainText("stage('Vérifier')");
  });

  test('la matrice donne une branche parallel par version, jamais matrix', async ({ page }) => {
    await page.goto('/jenkins/');
    await expect(page.locator('[data-code] code')).toContainText("stage('Tests (24)')");
    await expect(page.locator('[data-code] code')).toContainText("stage('Tests (26)')");
    await expect(page.locator('[data-code] code')).not.toContainText('matrix');
  });

  test('les plugins Jenkins requis sont listés sous le code', async ({ page }) => {
    await page.goto('/jenkins/');
    await expect(page.locator('[data-code]')).toContainText('Plugins Jenkins requis');
    await expect(page.locator('[data-code]')).toContainText('docker-workflow');
  });

  test('la shared library porte deux fichiers, basculables par onglets', async ({ page }) => {
    await page.goto('/jenkins-shared-library/');
    const onglets = page.locator('[data-code] [data-fichiers] button');
    await expect(onglets).toHaveCount(2);
    await expect(page.locator('[data-code] code')).toContainText('def call(Map params = [:]) {');
    await onglets.nth(1).click();
    await expect(page.locator('[data-code] code')).toContainText("@Library('my-shared-library@main') _");
    await expect(page.locator('[data-code] code')).toContainText('mySharedLibrary()');
  });
});

test.describe('QA design — 5 bloquants', () => {
  test('bloquant 1 : les lignes de code s’empilent sans débordement horizontal (1440 et 390)', async ({ page }) => {
    for (const [largeur, hauteur] of [[1440, 900], [390, 844]] as const) {
      await page.setViewportSize({ width: largeur, height: hauteur });
      await page.goto('/github-actions/');
      if (largeur < 800) {
        await page.locator('.tabs a[href="#code"]').click();
        await expect(page.locator('#code')).toBeVisible();
      }
      const pre = page.locator('#code pre');
      const lignes = page.locator('#code pre code > span');
      await expect(lignes.first()).toBeVisible();
      const premiere = await lignes.first().boundingBox();
      const deuxieme = await lignes.nth(1).boundingBox();
      expect(premiere).not.toBeNull();
      expect(deuxieme).not.toBeNull();
      // La 2e ligne commence sous la 1re (empilement vertical, pas côte à côte).
      expect(deuxieme!.y).toBeGreaterThanOrEqual(premiere!.y + premiere!.height - 1);
      // Aucun débordement horizontal du bloc de code.
      const depasse = await pre.evaluate((n) => n.scrollWidth - n.clientWidth);
      expect(depasse).toBeLessThanOrEqual(1);
    }
  });

  test('bloquant 2 : l’onglet actif porte aria-current et le trait, Schéma par défaut', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/github-actions/');
    const ongletSchema = page.locator('.tabs a[href="#schema"]');
    await expect(ongletSchema).toHaveAttribute('aria-current', 'page');
    // Le trait : box-shadow --active (inset 0 -3px), pas « none ».
    const ombre = await ongletSchema.evaluate((el) => getComputedStyle(el).boxShadow);
    expect(ombre).not.toBe('none');
    // Changer d’onglet synchronise l’état actif.
    await page.locator('.tabs a[href="#palette"]').click();
    await expect(page.locator('.tabs a[href="#palette"]')).toHaveAttribute('aria-current', 'page');
    await expect(ongletSchema).not.toHaveAttribute('aria-current', 'page');
  });

  test('bloquant 3 : en 1440×900, titre sur une ligne, sélecteur compact, panneaux en haut', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/github-actions/');
    const h1 = await page.locator('.constructeur .top h1').boundingBox();
    expect(h1).not.toBeNull();
    expect(h1!.height).toBeLessThanOrEqual(44); // 32 px × 1,1 ≈ 35 px sur une ligne
    const select = await page.locator('.constructeur .top select').boundingBox();
    expect(select).not.toBeNull();
    expect(select!.width).toBeLessThanOrEqual(240);
    const premierPanneau = await page.locator('.constructeur .bench > section').first().boundingBox();
    expect(premierPanneau).not.toBeNull();
    expect(premierPanneau!.y).toBeLessThanOrEqual(220);
  });

  test('bloquant 4 : trois gates en parallèle à 390 = trois lignes pleine largeur dans un cadre commun', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/github-actions/');
    await page.locator('.tabs a[href="#palette"]').click();
    await page.locator('[data-palette] details.gate summary').click();
    await page.locator('[data-palette] details.gate button[data-id="semgrep"]').click();
    await page.locator('.tabs a[href="#schema"]').click();
    await expect(page.locator('#schema')).toBeVisible();
    const groupe = page.locator('#schema .graph .jobs:has(> .gate:nth-child(3))');
    await expect(groupe).toHaveCount(1);
    const gates = groupe.locator('> .gate');
    await expect(gates).toHaveCount(3);
    const boites = [];
    for (let i = 0; i < 3; i++) boites.push(await gates.nth(i).boundingBox());
    for (const b of boites) expect(b).not.toBeNull();
    // Trois lignes empilées.
    for (let i = 1; i < 3; i++) {
      expect(boites[i]!.y).toBeGreaterThanOrEqual(boites[i - 1]!.y + boites[i - 1]!.height - 1);
    }
    // Pleine largeur commune : même bord gauche et même largeur.
    const xs = boites.map((b) => b!.x);
    const largeurs = boites.map((b) => b!.width);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThanOrEqual(1);
    expect(Math.max(...largeurs) - Math.min(...largeurs)).toBeLessThanOrEqual(1);
    // Le groupe forme un cadre commun (bordure visible).
    const bordure = await groupe.evaluate((el) => parseFloat(getComputedStyle(el).borderTopWidth));
    expect(bordure).toBeGreaterThan(0);
  });

  test('bloquant 5 : Entrée sur un nœud conserve le focus, Tab va au nœud suivant', async ({ page }) => {
    await page.setViewportSize({ width: 720, height: 900 });
    await page.goto('/github-actions/');
    const gitleaks = page.locator('#schema .node[data-id="gitleaks"]');
    await gitleaks.focus();
    await gitleaks.press('Enter');
    await expect(page.locator('#schema .node[data-id="gitleaks"]')).toHaveAttribute('aria-pressed', 'true');
    const actif = await page.evaluate(() => document.activeElement?.getAttribute('data-id'));
    expect(actif).toBe('gitleaks');
    await page.keyboard.press('Tab');
    const apresTab = await page.evaluate(() => document.activeElement?.getAttribute('data-id'));
    expect(apresTab).toBe('trivy');
  });
});
