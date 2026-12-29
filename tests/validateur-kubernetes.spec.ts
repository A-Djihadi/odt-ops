import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

// Validateur Kubernetes (ticket 14, seconde moitié), sur l'image Docker :
// exemple servi sans JavaScript, schéma chargé à la demande (lent, en échec,
// version changée en route), copie au premier clic, « Ouvrir dans… », Secrets,
// CSP, requêtes, 300 documents, mises en page 390 et 1440 px.

const URL_OUTIL = '/outils/validateur-kubernetes/';
const CHAMP = 'textarea[name="manifest"]';
const fixture = (nom: string) => readFileSync(`src/outils/validateur-kubernetes/fixtures/fautifs/${nom}`, 'utf8');
const CHUNK = (v: string) => new RegExp(`/_astro/${v.replace('.', '\\.')}-[^/]+\\.js$`);

async function saisir(page: Page, texte: string): Promise<void> {
  await page.locator(CHAMP).evaluate((el, val) => {
    (el as HTMLTextAreaElement).value = val;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, texte);
}

async function capturerCopie(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (t: string) => { (window as unknown as { __copie?: string }).__copie = t; } },
      configurable: true,
    });
  });
}

test('exemple servi sans JavaScript : 1 erreur, 1 non vérifiée, replica en ligne 20', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(URL_OUTIL);
  await expect(page.locator('h1')).toHaveText('Valider un manifest Kubernetes');
  await expect(page).toHaveTitle('Validateur de manifest Kubernetes (1.36 à 1.38) · ODT Ops');
  const rapport = page.locator('[data-rapport]');
  await expect(rapport.locator('.bar')).toContainText('3 documents');
  await expect(rapport.locator('.bar')).toContainText('1 erreur, 1 non vérifiée');
  await expect(rapport.locator('.diagnostic.danger')).toContainText('Erreur : Ligne 20, colonne 3');
  await expect(rapport.locator('.diagnostic.danger code')).toHaveText('spec.replica');
  await expect(rapport.locator('.diagnostic.warning')).toContainText('Non vérifiée');
  await expect(page.locator('a[href="/outils/validateur-yaml/"]')).toBeVisible();
  await context.close();
});

test('la page du validateur YAML mène au validateur Kubernetes', async ({ page }) => {
  await page.goto('/outils/validateur-yaml/');
  await expect(page.locator('h1')).toHaveText('Validateur YAML');
  await expect(page.locator('a[href="/outils/validateur-kubernetes/"]')).toBeVisible();
});

test('réseau lent au premier chargement : état visible, puis le verdict', async ({ page }) => {
  await page.route(CHUNK('1.38'), async (route) => {
    await new Promise((r) => setTimeout(r, 3000));
    await route.continue();
  });
  await page.goto(URL_OUTIL);
  await saisir(page, fixture('24-champ-1-38.yaml'));
  await expect(page.locator('[data-resultat] [role="status"]')).toHaveText('Chargement du schéma Kubernetes 1.38…');
  await expect(page.locator('[data-resultat] .bar')).toContainText('Conforme au schéma 1.38', { timeout: 15_000 });
});

test('échec du schéma : jamais « correct », bouton Réessayer qui aboutit', async ({ page }) => {
  let refuser = true;
  await page.route(CHUNK('1.38'), (route) => (refuser ? route.abort() : route.continue()));
  await page.goto(URL_OUTIL);
  await saisir(page, fixture('24-champ-1-38.yaml'));
  const resultat = page.locator('[data-resultat]');
  await expect(resultat.locator('.notice.danger')).toContainText('Schéma indisponible');
  await expect(resultat).not.toContainText('Correct');
  refuser = false;
  await resultat.getByRole('button', { name: 'Réessayer' }).click({ delay: 120 });
  await expect(resultat.locator('.bar')).toContainText('Conforme au schéma 1.38', { timeout: 15_000 });
});

test('changer de version pendant le chargement : le dernier choix gagne', async ({ page }) => {
  await page.route(CHUNK('1.37'), async (route) => {
    await new Promise((r) => setTimeout(r, 2500));
    await route.continue();
  });
  await page.goto(URL_OUTIL);
  await saisir(page, fixture('24-champ-1-38.yaml'));
  await expect(page.locator('[data-resultat] .bar')).toContainText('Conforme au schéma 1.38');
  await page.selectOption('select[name="version"]', '1.37');
  await expect(page.locator('[data-resultat] [role="status"]')).toContainText('1.37');
  await page.selectOption('select[name="version"]', '1.38');
  await expect(page.locator('[data-resultat] .bar')).toContainText('Conforme au schéma 1.38');
  // La réponse de 1.37, arrivée après, n'écrase pas celle de 1.38.
  await page.waitForTimeout(3500);
  await expect(page.locator('[data-resultat] .bar')).toContainText('Conforme au schéma 1.38');
  await expect(page.locator('[data-resultat]')).not.toContainText('hostCgroupNamespace');
  // Et 1.37 refuse bien ce champ.
  await page.selectOption('select[name="version"]', '1.37');
  await expect(page.locator('[data-resultat] .diagnostic.danger code')).toHaveText('spec.template.spec.containers[0].hostCgroupNamespace');
});

test('copie du rapport au premier clic, juste après une saisie', async ({ page }) => {
  await capturerCopie(page);
  await page.goto(URL_OUTIL);
  await saisir(page, fixture('04-port-texte.yaml'));
  await page.getByRole('button', { name: 'Copier le rapport' }).click({ delay: 120 });
  await expect.poll(() => page.evaluate(() => (window as unknown as { __copie?: string }).__copie)).toContain('spec.ports[0].port');
  const copie = await page.evaluate(() => (window as unknown as { __copie?: string }).__copie ?? '');
  expect(copie.split('\n')[0]).toBe('1 document · 1 erreur');
  expect(copie).toContain('Service / web · Erreur : Ligne 9, colonne 11 · spec.ports[0].port · Mauvais type.');
});

test('aucune valeur de Secret dans la page ni dans la copie', async ({ page }) => {
  await capturerCopie(page);
  await page.goto(URL_OUTIL);
  await saisir(page, fixture('21-secret.yaml'));
  await expect(page.locator('[data-resultat] .bar')).toContainText('4 erreurs');
  await page.locator('[data-resultat] details summary').click();
  await page.getByRole('button', { name: 'Copier le rapport' }).click({ delay: 120 });
  await expect.poll(() => page.evaluate(() => (window as unknown as { __copie?: string }).__copie ?? '')).toContain('stringData');
  const visible = (await page.locator('[data-resultat]').innerText()) + (await page.evaluate(() => (window as unknown as { __copie?: string }).__copie ?? ''));
  for (const v of ['S3cr3t', '5432', '12345678', 'UzNjcjN0']) expect(visible).not.toContain(v);
  await expect(page.locator('[data-resultat] details')).toContainText('Extrait masqué');
});

test('« Ouvrir dans… » : le manifest reçu est validé dès l’arrivée, puis sessionStorage est vide', async ({ page }) => {
  await page.addInitScript((texte) => {
    if (location.pathname === '/outils/validateur-kubernetes/' && !sessionStorage.getItem('deja')) {
      sessionStorage.setItem('deja', '1');
      sessionStorage.setItem('odt-ops:ouvrir-dans', JSON.stringify({ cible: 'validateur-kubernetes', champ: 'manifest', texte, source: 'generateur-manifest' }));
    }
  }, fixture('02-requis-manquant.yaml'));
  await page.goto(URL_OUTIL);
  await expect(page.locator('[data-provenance]')).toHaveText('Manifest reçu du générateur');
  await expect(page.locator('[data-resultat] .diagnostic.danger code')).toHaveText('spec.selector');
  expect(await page.evaluate(() => sessionStorage.getItem('odt-ops:ouvrir-dans'))).toBeNull();
});

test('seules requêtes : nos schémas ; le texte collé ne part jamais ; aucune violation de CSP', async ({ page }) => {
  const ORIGINE = new URL(process.env.BASE_URL ?? 'http://localhost:8080').origin;
  const requetes: { url: string; corps: string }[] = [];
  const violations: string[] = [];
  page.on('console', (m) => {
    if (/Content Security Policy|Content-Security-Policy|Refused to/i.test(m.text())) violations.push(m.text());
  });
  await page.goto(URL_OUTIL);
  page.on('request', (req) => requetes.push({ url: req.url(), corps: req.postData() ?? '' }));
  const sentinelle = 'SENTINELLE-k8s-4d3c2b1a';
  await saisir(page, `apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: ${sentinelle}\ndata:\n  a: b\n`);
  await expect(page.locator('[data-resultat] [data-rapport]')).toContainText(sentinelle);
  await page.selectOption('select[name="version"]', '1.36');
  await expect(page.locator('[data-resultat] .bar')).toContainText('Conforme au schéma 1.36');
  const urls = requetes.map((r) => r.url);
  expect(urls.every((u) => u.startsWith(ORIGINE))).toBe(true);
  expect(urls.filter((u) => !/\/_astro\/(executeur|1\.3[678])-[^/]+\.js$/.test(u))).toEqual([]);
  expect(urls.filter((u) => /\/_astro\/1\.3[678]-/.test(u)).length).toBe(2);
  expect(requetes.some((r) => r.url.includes(sentinelle) || r.corps.includes(sentinelle))).toBe(false);
  expect(violations).toEqual([]);
});

test('300 documents en moins de 5 s', async ({ page }) => {
  const doc = 'apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: web\nspec:\n  selector:\n    matchLabels: {app: web}\n  template:\n    metadata:\n      labels: {app: web}\n    spec:\n      containers:\n      - name: web\n        image: nginx\n';
  await page.goto(URL_OUTIL);
  // Schéma déjà chargé : on mesure la validation, pas le réseau.
  await saisir(page, doc);
  await expect(page.locator('[data-resultat] .bar')).toContainText('1 document');
  const t0 = Date.now();
  await saisir(page, Array(300).fill(doc).join('---\n'));
  await expect(page.locator('[data-resultat] .bar')).toContainText('300 documents', { timeout: 5000 });
  expect(Date.now() - t0).toBeLessThan(5000);
});

test('clavier : changer de version au clavier relance la validation', async ({ page }) => {
  await page.goto(URL_OUTIL);
  await saisir(page, fixture('24-champ-1-38.yaml'));
  await expect(page.locator('[data-resultat] .bar')).toContainText('Conforme au schéma 1.38');
  await page.locator('select[name="version"]').focus();
  await page.keyboard.press('ArrowDown');
  // WebKit ouvre la liste au clavier sans changer la valeur : on choisit.
  if ((await page.locator('select[name="version"]').inputValue()) === '1.38') await page.selectOption('select[name="version"]', '1.37');
  await expect(page.locator('[data-resultat] .diagnostic.danger')).toBeVisible();
});

for (const largeur of [390, 1440]) {
  test(`${largeur} px : aucun débordement, cibles ≥ 44 px, erreur visible au premier écran`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: largeur === 390 ? 844 : 900 });
    await page.goto(URL_OUTIL);
    await saisir(page, `${fixture('23-inconnus-imbriques.yaml')}---\napiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: ${'tres-long-nom-'.repeat(8)}\n`);
    await expect(page.locator('[data-resultat] .diagnostic.danger').first()).toBeVisible();
    const deborde = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(deborde).toBe(false);
    const tropPetit = await page.locator('a,button,input,select,summary,textarea').evaluateAll((els) =>
      (els as HTMLElement[])
        .filter((e) => e.getClientRects().length && (e.offsetWidth < 44 || e.offsetHeight < 44))
        .map((e) => e.outerHTML.slice(0, 120)),
    );
    expect(tropPetit).toEqual([]);
    await page.evaluate(() => window.scrollTo(0, 0));
    const boite = await page.locator('[data-resultat] .diagnostic.danger').first().boundingBox();
    expect(boite).not.toBeNull();
    expect(boite!.y + boite!.height).toBeLessThanOrEqual(largeur === 390 ? 844 : 900);
  });
}
