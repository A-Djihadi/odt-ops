import { expect, test, type Page } from '@playwright/test';

// Comparateur de textes et de fichiers (ticket 9) : exemple servi sans
// JavaScript ; vues par chemin, ligne et mot ; dépôt par bouton ou par
// glisser-déposer, sans requête réseau ; refus avant lecture ; erreur sous le
// bon champ, visible au premier écran ; copie identique à l'affichage ;
// texte piégé rendu en texte ; aucun débordement à 390 et 1440 px.

const URL_OUTIL = '/outils/comparateur-textes/';
const resultat = (page: Page) => page.locator('[data-resultat]');
const visible = (page: Page) => page.locator('[data-resultat] [data-panneau]:not([hidden])');

// Pose une valeur puis déclenche `input` : le chemin de l'utilisateur, sans le
// clavier (fill est très lent sur de longs textes).
async function poser(page: Page, nom: 'avant' | 'apres', valeur: string): Promise<void> {
  await page.locator(`textarea[name="${nom}"]`).evaluate((el, v) => {
    (el as HTMLTextAreaElement).value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, valeur);
}

// Dépôt simulé : un vrai DragEvent avec un DataTransfer qui porte un File.
async function deposer(page: Page, nom: 'avant' | 'apres', fichier: { nom: string; texte?: string; octets?: number[] }) {
  await page.locator(`[data-depot="${nom}"]`).evaluate((zone, f) => {
    const contenu = f.octets ? new Uint8Array(f.octets) : (f.texte ?? '');
    const dt = new DataTransfer();
    dt.items.add(new File([contenu], f.nom));
    zone.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }));
    zone.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, fichier);
}

async function capturerCopie(page: Page): Promise<void> {
  // WebKit n'autorise pas `clipboard-write` : on capture l'écriture.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (t: string) => { (window as unknown as { __copie?: string }).__copie = t; } },
      configurable: true,
    });
  });
}

test('exemple servi sans JavaScript : vue par chemin, signe hors de la rature', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(URL_OUTIL);
  await expect(page.locator('h1')).toHaveText('Comparer deux fichiers');
  await expect(page).toHaveTitle('Comparer deux textes ou fichiers (diff) · ODT Ops');
  const ligne = page.locator('[data-panneau="chemin"] .change');
  await expect(ligne).toHaveCount(1);
  await expect(ligne.locator('code').first()).toHaveText('spec.replicas');
  await expect(ligne.locator('del')).toHaveText('2');
  await expect(ligne.locator('ins')).toHaveText('3');
  await expect(ligne.locator('code').nth(1)).toHaveText('− 2');
  await expect(page.locator('[data-panneau="chemin"] .bar')).toContainText('1 modification');
  await expect(page.locator('[data-panneau="chemin"] .bar')).toContainText('Deployment / my-app');
  await context.close();
});

test('vues par ligne et par mot, au clic humain juste après une saisie', async ({ page }) => {
  await page.goto(URL_OUTIL);
  await page.fill('textarea[name="apres"]', 'apiVersion: apps/v1\nkind: Deployment\nmetadata: {name: my-app}\nspec:\n  replicas: 4');
  await page.getByRole('button', { name: 'Par ligne' }).click({ delay: 120 });
  await expect(page.getByRole('button', { name: 'Par ligne' })).toHaveAttribute('aria-pressed', 'true');
  await expect(visible(page)).toContainText('replicas: 4');
  await expect(visible(page).locator('code').first()).toHaveText('− 5     replicas: 2');
  await page.getByRole('button', { name: 'Par mot' }).click({ delay: 120 });
  await expect(visible(page).locator('code')).toHaveText('5     replicas: − 2 + 4');
  // La vue choisie survit au calcul suivant.
  await page.fill('textarea[name="apres"]', 'apiVersion: apps/v1\nkind: Deployment\nmetadata: {name: my-app}\nspec:\n  replicas: 5');
  await expect(visible(page).locator('code')).toHaveText('5     replicas: − 2 + 5');
  await expect(page.getByRole('button', { name: 'Par mot' })).toHaveAttribute('aria-pressed', 'true');
});

test('« Copier » copie exactement la vue affichée, dès le premier clic', async ({ page }) => {
  await capturerCopie(page);
  await page.goto(URL_OUTIL);
  await page.fill('textarea[name="apres"]', 'apiVersion: apps/v1\nkind: Deployment\nmetadata: {name: my-app}\nspec:\n  replicas: 7');
  await expect(visible(page)).toContainText('7');
  const bouton = page.locator('[data-resultat] [data-copy]');
  await bouton.click({ delay: 120 });
  await expect(bouton.locator('span')).toHaveText('Copié');
  const copie = await page.evaluate(() => (window as unknown as { __copie?: string }).__copie);
  expect(copie).toBe('1 modification Deployment / my-app\nspec.replicas − 2 → + 7');

  await page.getByRole('button', { name: 'Par ligne' }).click({ delay: 120 });
  await bouton.click({ delay: 120 });
  const copieLignes = await page.evaluate(() => (window as unknown as { __copie?: string }).__copie);
  const affiche = await visible(page).locator('code').allTextContents();
  expect(copieLignes).toBe(affiche.join('\n'));
});

test('fichier choisi par bouton : nom affiché, texte chargé, retrait au clic humain', async ({ page }) => {
  await page.goto(URL_OUTIL);
  await page.locator('[data-depot="avant"] input[type="file"]').setInputFiles({
    name: 'avant.yaml',
    mimeType: 'application/yaml',
    buffer: Buffer.from('a: 1\nb: 2\n'),
  });
  await expect(page.locator('[data-depot="avant"] [data-nom-fichier]')).toHaveText('avant.yaml');
  await expect(page.locator('textarea[name="avant"]')).toHaveValue('a: 1\nb: 2\n');
  const retirer = page.getByRole('button', { name: 'Retirer avant.yaml' });
  await retirer.click({ delay: 120 });
  await expect(page.locator('[data-depot="avant"] [data-nom-fichier]')).toBeHidden();
  await expect(page.locator('textarea[name="avant"]')).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Choisir un fichier : Avant' })).toBeFocused();
  await expect(resultat(page)).toContainText('Ajoute un texte dans Avant pour comparer.');
});

test('deux fichiers déposés : aucune requête réseau pendant le dépôt', async ({ page }) => {
  await page.goto(URL_OUTIL);
  // Premier calcul : le Worker (même origine) est chargé avant la mesure.
  await page.fill('textarea[name="avant"]', 'x: 1');
  await expect(resultat(page)).toContainText('x');
  const requetes: string[] = [];
  page.on('request', (r) => requetes.push(`${r.method()} ${r.url()}`));
  await deposer(page, 'avant', { nom: 'avant.yaml', texte: 'apiVersion: v1\nkind: ConfigMap\nmetadata: {name: web}\ndata: {mode: lent}\n' });
  await deposer(page, 'apres', { nom: 'apres.json', texte: '{"apiVersion":"v1","kind":"ConfigMap","metadata":{"name":"web"},"data":{"mode":"rapide"}}' });
  await expect(page.locator('[data-depot="apres"] [data-nom-fichier]')).toHaveText('apres.json');
  await expect(page.locator('[data-panneau="chemin"] .change')).toContainText('data.mode');
  await page.waitForTimeout(300);
  expect(requetes).toEqual([]);
});

test('fichier de 1,1 Mo refusé avant lecture ; PDF et Excel refusés avec un message clair', async ({ page }) => {
  await page.goto(URL_OUTIL);
  const avant = await page.locator('textarea[name="avant"]').inputValue();
  await page.locator('[data-depot="avant"] input[type="file"]').setInputFiles({
    name: 'gros.yaml',
    mimeType: 'text/plain',
    buffer: Buffer.alloc(1_100_000, 'a'),
  });
  await expect(page.locator('#erreur-depot-avant')).toHaveText(
    'Fichier refusé : Ce fichier fait 1,1 Mo. Choisis un fichier de 300 Ko maximum.',
  );
  await expect(page.locator('textarea[name="avant"]')).toHaveValue(avant);
  await expect(page.locator('textarea[name="avant"]')).toHaveAttribute('aria-describedby', 'erreur-depot-avant');

  await deposer(page, 'apres', { nom: 'facture.pdf', texte: '%PDF-1.7' });
  await expect(page.locator('#erreur-depot-apres')).toContainText('Format refusé : Les fichiers Excel, Word, PDF');
  await deposer(page, 'apres', { nom: 'donnees', octets: [0x50, 0x4b, 0x03, 0x04, 0, 0] });
  await expect(page.locator('#erreur-depot-apres')).toContainText('Format refusé');
});

test('YAML illisible d’un seul côté : erreur sous ce champ, visible au premier écran à 390 px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(URL_OUTIL);
  await page.fill('textarea[name="apres"]', 'app:\n  name: web\n port: 80\n');
  const erreur = page.locator('#erreur-apres');
  await expect(erreur).toContainText('Ligne 3, colonne 2 : YAML illisible');
  await expect(page.locator('textarea[name="apres"]')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('textarea[name="apres"]')).toHaveAttribute('aria-describedby', 'erreur-apres');
  await expect(page.locator('textarea[name="avant"]')).not.toHaveAttribute('aria-invalid', 'true');
  const boite = await erreur.boundingBox();
  expect(boite!.y + boite!.height).toBeLessThanOrEqual(844);
  // La vue par ligne reste là.
  await expect(page.getByRole('button', { name: 'Par chemin' })).toHaveCount(0);
  await expect(visible(page)).toContainText('port: 80');
});

test('CRLF d’un fichier, textes identiques et même sens en YAML et JSON annoncés', async ({ page }) => {
  await page.goto(URL_OUTIL);
  // Un textarea ramène les fins de ligne à LF : le CRLF vient d'un fichier.
  await deposer(page, 'avant', { nom: 'windows.txt', texte: 'a\r\nb\r\n' });
  await poser(page, 'apres', 'a\nb\n');
  await expect(resultat(page).locator('.notice.warning')).toContainText('Avant : CRLF. Après : LF.');
  await expect(visible(page)).toContainText('Aucune ligne ne change.');
  await deposer(page, 'apres', { nom: 'windows2.txt', texte: 'a\r\nb\r\n' });
  await expect(resultat(page).locator('.notice.success')).toContainText('Textes identiques');
  await poser(page, 'avant', 'b: 2\na: 1\n');
  await poser(page, 'apres', '{"a": 1, "b": 2}');
  await expect(resultat(page).locator('.notice.success')).toContainText('Même sens, formats différents : Avant en YAML, Après en JSON.');
});

test('texte et nom de fichier piégés restent du texte', async ({ page }) => {
  let alerte = false;
  page.on('dialog', async (d) => {
    alerte = true;
    await d.dismiss();
  });
  await page.goto(URL_OUTIL);
  await poser(page, 'avant', 'titre: <img src=x onerror=alert(1)>\n');
  await deposer(page, 'apres', { nom: '<img src=x onerror=alert(2)>.yaml', texte: 'titre: <b>gras</b>\n' });
  await expect(page.locator('[data-depot="apres"] [data-nom-fichier]')).toHaveText('<img src=x onerror=alert(2)>.yaml');
  await expect(page.locator('[data-panneau="chemin"]')).toContainText('"<img src=x onerror=alert(1)>"');
  expect(await page.locator('main img, main b').count()).toBe(0);
  expect(alerte).toBe(false);
});

for (const largeur of [390, 1440]) {
  test(`aucun débordement ni cible sous 44 px à ${largeur} px, valeurs longues comprises`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 900 });
    await page.goto(URL_OUTIL);
    const long = `${'tres-long-nom-de-ressource-'.repeat(8)}fin`;
    await poser(page, 'avant', `metadata:\n  ${long}: ${long}\n  ligne: ${'x'.repeat(50_000)}\n`);
    await poser(page, 'apres', `metadata:\n  ${long}: autre-${long}\n  ligne: ${'y'.repeat(50_000)}\n`);
    await deposer(page, 'avant', { nom: `${'fichier-au-nom-tres-long-'.repeat(6)}.yaml`, texte: `metadata:\n  ${long}: ${long}\n` });
    for (const vue of ['Par chemin', 'Par ligne', 'Par mot']) {
      await page.getByRole('button', { name: vue }).click();
      const deborde = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      expect(deborde, `débordement en vue ${vue}`).toBe(false);
    }
    const tropPetit = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('main button, main a, main summary, main textarea')]
        .filter((el) => el.offsetParent !== null)
        .map((el) => ({ t: el.textContent?.trim().slice(0, 30), r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.height < 44 || r.width < 44)
        .map(({ t, r }) => `${t} ${Math.round(r.width)}x${Math.round(r.height)}`),
    );
    expect(tropPetit).toEqual([]);
  });

  test(`signe sur la première ligne d’une valeur longue, hors de la rature, à ${largeur} px`, async ({ page }, info) => {
    await page.setViewportSize({ width: largeur, height: 900 });
    await page.goto(URL_OUTIL);
    await poser(page, 'avant', 'image: "registry.example.com/equipe/api:1.4.2"\n');
    await poser(page, 'apres', 'image: "registry.example.com/equipe/api:1.5.0"\n');
    await page.getByRole('button', { name: 'Par chemin' }).click();
    const ecarts = await visible(page).locator('.change code:has(del), .change code:has(ins)').evaluateAll((codes) =>
      codes.map((code) => {
        const r = document.createRange();
        r.selectNodeContents(code.firstChild!);
        const signe = r.getBoundingClientRect();
        const valeur = code.querySelector('del, ins')!;
        return { texte: code.firstChild!.textContent!.trim(), ecart: Math.abs(valeur.getClientRects()[0].top - signe.top) };
      }),
    );
    expect(ecarts.map((e) => e.texte)).toEqual(['−', '+']);
    for (const e of ecarts) expect(e.ecart, `signe ${e.texte} seul sur sa ligne`).toBeLessThan(8);
    await visible(page).screenshot({ path: info.outputPath(`signe-${largeur}.png`) });
  });
}

test('clavier : Tab atteint les champs, le dépôt, les vues et Copier ; Entrée change de vue', async ({ page }) => {
  await page.goto(URL_OUTIL);
  await page.locator('textarea[name="avant"]').focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Choisir un fichier : Avant' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('textarea[name="apres"]')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Choisir un fichier : Après' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Par chemin' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Par ligne' })).toHaveAttribute('aria-pressed', 'true');
  await expect(visible(page)).toHaveAttribute('data-panneau', 'ligne');
});

test('aucune violation de CSP pendant la saisie, le dépôt et le changement de vue', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (m) => {
    if (/Content Security Policy|Content-Security-Policy|Refused to/i.test(m.text())) violations.push(m.text());
  });
  await page.goto(URL_OUTIL);
  await page.evaluate(() => {
    document.addEventListener('securitypolicyviolation', (e) => console.error(`Refused to ${e.violatedDirective}`));
  });
  await page.fill('textarea[name="avant"]', 'a: 1\nb: [1, 2]\n');
  await deposer(page, 'apres', { nom: 'apres.json', texte: '{"a": 2, "b": [2, 1]}' });
  await expect(resultat(page)).toContainText('Liste réordonnée');
  await page.getByRole('button', { name: 'Par mot' }).click({ delay: 120 });
  await page.getByRole('button', { name: 'Retirer apres.json' }).click({ delay: 120 });
  await page.waitForTimeout(300);
  expect(violations).toEqual([]);
});

test('lien réciproque avec le validateur YAML', async ({ page }) => {
  await page.goto(URL_OUTIL);
  await expect(page.locator('article a[href="/outils/validateur-yaml/"]')).toHaveText('Validateur YAML');
  await page.goto('/outils/validateur-yaml/');
  await expect(page.locator('article a[href="/outils/comparateur-textes/"]')).toHaveText('Comparer deux fichiers');
});
