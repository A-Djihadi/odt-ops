import { expect, test } from '@playwright/test';

// Validateur YAML (ticket 14, première moitié) : l'exemple et son résultat sont
// servis sans JavaScript ; une erreur d'indentation affiche ligne et colonne ;
// une clé dupliquée devient une alerte ; la saisie ne déclenche aucune requête
// réseau ; aucun débordement horizontal à 390 et 1440 px.

test('affiche l’exemple, le JSON et l’alerte YAML 1.1 sans JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/outils/validateur-yaml/');
  await expect(page.locator('h1')).toHaveText('Validateur YAML');
  await expect(page.locator('[data-resultat]')).toContainText('"pays": "no"');
  await expect(page.locator('[data-resultat] .notice.warning')).toContainText('YAML 1.1');
  await expect(page.locator('[data-resultat] .box .bar')).toContainText('JSON');
  await context.close();
});

test('erreur d’indentation : « Ligne 3, colonne 2 »', async ({ page }) => {
  await page.goto('/outils/validateur-yaml/');
  await page.fill('textarea[name="yaml"]', 'app:\n  name: web\n port: 80\n');
  await expect(page.locator('#erreur-champ')).toContainText('Ligne 3, colonne 2');
  await expect(page.locator('textarea[name="yaml"]')).toHaveAttribute('aria-invalid', 'true');
});

test('clé dupliquée en alerte, pas en erreur', async ({ page }) => {
  await page.goto('/outils/validateur-yaml/');
  await page.fill('textarea[name="yaml"]', 'pays: no\nville: Lille\npays: fr\n');
  await expect(page.locator('[data-resultat]')).toContainText('Clé dupliquée');
  await expect(page.locator('[data-resultat] .notice.danger')).toHaveCount(0);
  await expect(page.locator('[data-resultat] .box')).toContainText('"pays"');
});

test('une bombe d’alias est refusée', async ({ page }) => {
  const lignes = ['a: &a [1,1,1,1,1,1,1,1,1]'];
  let prev = 'a';
  for (let i = 0; i < 9; i++) {
    const lettre = String.fromCharCode(98 + i);
    lignes.push(`${lettre}: &${lettre} [${Array(9).fill('*' + prev).join(',')}]`);
    prev = lettre;
  }
  await page.goto('/outils/validateur-yaml/');
  await page.fill('textarea[name="yaml"]', lignes.join('\n'));
  await expect(page.locator('#erreur-champ')).toContainText('alias', { timeout: 5000 });
});

test('95 Ko donnent un résultat, sans message d’arrêt', async ({ page }) => {
  const construire = (valeur: string) => {
    let texte = '';
    for (let i = 0; texte.length < 95_000; i++) texte += `cle${i}: ${valeur}\n`;
    return texte;
  };
  // `fill` passe par insertText, très lent sur ~95 Ko ; on pose la valeur puis
  // on déclenche `input` (le même chemin que l'utilisateur, sans le clavier).
  const saisir = (valeur: string) =>
    page.locator('textarea[name="yaml"]').evaluate((el, val) => {
      (el as HTMLTextAreaElement).value = val;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, valeur);

  await page.goto('/outils/validateur-yaml/');
  await saisir(construire('valeur'));
  await expect(page.locator('[data-resultat] .box')).toContainText('"cle0"', { timeout: 15000 });
  await expect(page.locator('#erreur-champ')).toBeHidden();

  await saisir(construire('no'));
  await expect(page.locator('[data-resultat] .box')).toContainText('"cle0"', { timeout: 15000 });
  await expect(page.locator('#erreur-champ')).toBeHidden();
});

test('la saisie ne déclenche aucune requête réseau', async ({ page }) => {
  const ORIGINE = new URL(process.env.BASE_URL ?? 'http://localhost:8080').origin;
  const externes: string[] = [];
  page.on('request', (req) => {
    const u = req.url();
    if (u.startsWith('http') && !u.startsWith(ORIGINE)) externes.push(u);
  });
  await page.goto('/outils/validateur-yaml/');
  const sentinelle = 'SENTINELLE-9f8a7b6c';
  await page.fill('textarea[name="yaml"]', `cle: ${sentinelle}\n`);
  await page.waitForTimeout(800);
  expect(externes).toEqual([]);
});

for (const largeur of [390, 1440]) {
  test(`aucun débordement horizontal et cibles ≥ 44 px à ${largeur} px`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 900 });
    await page.goto('/outils/validateur-yaml/');
    const deborde = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(deborde).toBe(false);
    const tropPetit = await page.locator('a,button,input,select,summary,textarea').evaluateAll((els) =>
      (els as HTMLElement[])
        .filter((e) => e.getClientRects().length && (e.offsetWidth < 44 || e.offsetHeight < 44))
        .map((e) => e.outerHTML),
    );
    expect(tropPetit).toEqual([]);
  });
}

test('« Copier » copie exact dès le premier clic après une saisie (120 ms)', async ({ page }) => {
  // WebKit n'autorise pas `clipboard-write` : on capture l'écriture dans une
  // variable du `window` au lieu de demander le presse-papiers (le moteur des
  // iPhone est pourtant celui où le défaut a été constaté).
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (t: string) => { (window as unknown as { __copie?: string }).__copie = t; } },
      configurable: true,
    });
  });
  await page.goto('/outils/validateur-yaml/');
  await page.fill('textarea[name="yaml"]', 'a: "x   y"\nb: 2');
  await expect(page.locator('[data-resultat]')).toContainText('"x   y"');
  const bouton = page.locator('[data-resultat] [data-copy]').first();
  await bouton.click({ delay: 120 });
  await expect(bouton.locator('span')).toHaveText('Copié');
  const copie = await page.evaluate(() => (window as unknown as { __copie?: string }).__copie);
  expect(JSON.parse(copie!)).toEqual({ a: 'x   y', b: 2 });
});
