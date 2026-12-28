import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

// Visualiseur d'infra (ticket 13) : exemple servi sans JavaScript, saisie et
// exports au clic humain juste après la saisie, fichiers téléchargés rouverts,
// erreur visible au premier écran, 12 ressources à 390 px, noms de 63
// caractères, aucun débordement ni chevauchement, cibles de 44 px, clavier,
// aucune violation de CSP et aucune requête réseau.

const URL_OUTIL = '/outils/visualiseur-infra/';
const champ = (page: Page) => page.locator('textarea[name="manifest"]');
const resultat = (page: Page) => page.locator('[data-resultat]');

async function capturerCopie(page: Page): Promise<void> {
  // WebKit n'autorise pas `clipboard-write` : on capture l'écriture.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (t: string) => { (window as unknown as { __copie?: string }).__copie = t; } },
      configurable: true,
    });
  });
}

// 12 ressources aux noms de 63 caractères : 4 applications (Service et
// Deployment), un Ingress, une ConfigMap, un Secret et un PVC.
const nom = (i: number) => `application-au-nom-tres-long-pour-tester-la-mise-en-page-${String(i).padStart(2, '0')}`.slice(0, 63);
function douze(): string {
  const docs: string[] = [];
  for (let i = 0; i < 4; i++) {
    docs.push(`apiVersion: v1
kind: Service
metadata: {name: ${nom(i)}}
spec:
  selector: {app: ${nom(i)}}
  ports: [{name: http, port: 80, targetPort: http}]`);
    docs.push(`apiVersion: apps/v1
kind: Deployment
metadata: {name: ${nom(i)}}
spec:
  selector: {matchLabels: {app: ${nom(i)}}}
  template:
    metadata: {labels: {app: ${nom(i)}}}
    spec:
      containers:
      - name: c
        image: x
        ports: [{name: http, containerPort: 8080}]
        envFrom: [{configMapRef: {name: ${nom(10)}}}, {secretRef: {name: ${nom(11)}}}]
      volumes: [{name: d, persistentVolumeClaim: {claimName: ${nom(i === 3 ? 13 : 12)}}}]`);
  }
  docs.push(`apiVersion: networking.k8s.io/v1
kind: Ingress
metadata: {name: ${nom(20)}}
spec:
  rules:
  - host: ${nom(21)}.example.com
    http:
      paths: [{path: /, pathType: Prefix, backend: {service: {name: ${nom(0)}, port: {name: http}}}}]`);
  docs.push(`apiVersion: v1\nkind: ConfigMap\nmetadata: {name: ${nom(10)}}`);
  docs.push(`apiVersion: v1\nkind: Secret\nmetadata: {name: ${nom(11)}}\nstringData: {cle: valeur-secrete-de-test}`);
  docs.push(`apiVersion: v1\nkind: PersistentVolumeClaim\nmetadata: {name: ${nom(12)}}`);
  return docs.join('\n---\n');
}

test('exemple servi sans JavaScript : sections par application, lien cassé sous les pods', async ({ browser }) => {
  const contexte = await browser.newContext({ javaScriptEnabled: false });
  const page = await contexte.newPage();
  await page.goto(URL_OUTIL);
  await expect(page.locator('[data-infra] .bar strong').first()).toHaveText('12 ressources');
  await expect(page.locator('.routes section h2')).toHaveText(['web', 'api', 'jobs']);
  const api = page.locator('.routes section').nth(1);
  await expect(api.locator('.deps li.missing')).toContainText('ConfigMap api-config');
  await expect(api.locator('.deps li.missing strong')).toHaveText('absente');
  await expect(page.locator('[data-export]')).toHaveText(['SVG', 'PNG', 'Mermaid']);
  // Le guide ingress n'est pas encore publié : aucun lien vers lui.
  await expect(page.locator('a[href^="/guides/"]')).toHaveCount(0);
  await contexte.close();
});

test('Compose collé : format détecté et dit à l’écran', async ({ page }) => {
  await page.goto(URL_OUTIL);
  await champ(page).fill('services:\n  web:\n    image: nginx\n    depends_on: [api]\n  api:\n    image: api\n');
  await expect(resultat(page).locator('.bar small').first()).toHaveText('Compose. Réseau : default');
});

test('Mermaid copié et SVG, PNG téléchargés dès le premier clic humain, juste après une saisie', async ({ page }) => {
  await capturerCopie(page);
  // Worker lent à charger : le clic arrive avant le premier résultat. Le
  // schéma exporté doit pourtant être celui de la saisie, pas l'exemple.
  await page.route(/\/_astro\/executeur[^/]*\.js$/, async (r) => {
    await new Promise((ok) => setTimeout(ok, 1500));
    await r.continue();
  });
  await page.goto(URL_OUTIL);
  const texte = douze();
  await champ(page).fill(texte);
  await page.getByRole('button', { name: 'Copier le texte Mermaid' }).click({ delay: 120 });
  await expect.poll(() => page.evaluate(() => (window as unknown as { __copie?: string }).__copie ?? '')).toContain(nom(3));
  const mermaid = await page.evaluate(() => (window as unknown as { __copie?: string }).__copie ?? '');
  expect(mermaid).not.toContain('valeur-secrete-de-test');
  expect(mermaid).toContain('-.->|"cassé : volumes"|');

  await champ(page).fill(`${texte}\n---\napiVersion: v1\nkind: ConfigMap\nmetadata: {name: derniere-ajoutee}`);
  const [svg] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Télécharger le SVG' }).click({ delay: 120 })]);
  expect(svg.suggestedFilename()).toBe('infra.svg');
  const contenuSvg = readFileSync((await svg.path())!, 'utf8');
  expect(contenuSvg.startsWith('<svg')).toBe(true);
  expect(contenuSvg).toContain('derniere-ajoutee'); // le schéma de la dernière saisie
  expect(contenuSvg).not.toContain('valeur-secrete-de-test');
  // Rouvert : le SVG s'affiche comme image, sans erreur.
  const dims = await page.evaluate(async (s) => {
    const img = new Image();
    await new Promise((ok, ko) => {
      img.onload = ok;
      img.onerror = ko;
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}`;
    });
    return { l: img.width, h: img.height };
  }, contenuSvg);
  expect(dims.l).toBeGreaterThan(100);

  const [png] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Télécharger le PNG' }).click({ delay: 120 })]);
  expect(png.suggestedFilename()).toBe('infra.png');
  const octets = readFileSync((await png.path())!);
  expect(octets.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
  expect(octets.readUInt32BE(16)).toBe(dims.l * 2);
  expect(octets.readUInt32BE(20)).toBe(dims.h * 2);
});

test('valeur d’un Secret absente de la page et des exports', async ({ page }) => {
  await page.goto(URL_OUTIL);
  await champ(page).fill(douze());
  await expect(resultat(page).locator('.routes section h2').first()).toHaveText(nom(0));
  const html = await resultat(page).evaluate((el) => el.innerHTML);
  expect(html).toContain(nom(11));
  expect(html).not.toContain('valeur-secrete-de-test');
});

test('modèle Helm : erreur sous le champ, visible au premier écran à 390 px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(URL_OUTIL);
  await champ(page).fill('image: {{ .Values.image }}\n');
  const erreur = page.locator('#erreur-manifest');
  await expect(erreur).toHaveText('Modèle Helm : Modèle Helm, à rendre d’abord avec helm template.');
  const boite = await erreur.boundingBox();
  expect(boite!.y + boite!.height).toBeLessThanOrEqual(844);
  await expect(champ(page)).toHaveAttribute('aria-invalid', 'true');
});

test('bombe d’alias, 1,1 Mo et 301 ressources : refus clair en moins de 2 s', async ({ page }) => {
  await page.goto(URL_OUTIL);
  const bombe = ['a: &a ["x","x","x","x","x","x","x","x","x"]'];
  for (let i = 1; i < 9; i++) bombe.push(`${String.fromCharCode(97 + i)}: &${String.fromCharCode(97 + i)} [${Array(9).fill(`*${String.fromCharCode(96 + i)}`).join(',')}]`);
  const cas: [string, RegExp][] = [
    [`apiVersion: v1\nkind: ConfigMap\n${bombe.join('\n')}\n`, /Trop d'alias YAML/],
    [`apiVersion: v1\nkind: ConfigMap\nmetadata: {name: x}\ndata: {v: "${'x'.repeat(1_100_000)}"}\n`, /Texte trop lourd : 1,1 Mo reçus. Limite : 1 Mo./],
    [Array.from({ length: 301 }, (_, i) => `apiVersion: v1\nkind: ConfigMap\nmetadata: {name: c${i}}`).join('\n---\n'), /Trop de ressources : 301 ressources/],
  ];
  for (const [texte, attendu] of cas) {
    await champ(page).evaluate((el, v) => {
      (el as HTMLTextAreaElement).value = v;
      (window as unknown as { __t0: number }).__t0 = performance.now();
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, texte);
    await expect(page.locator('#erreur-manifest')).toHaveText(attendu, { timeout: 2000 });
    const ms = await page.evaluate(() => performance.now() - (window as unknown as { __t0: number }).__t0);
    expect(ms, `refus en ${Math.round(ms)} ms`).toBeLessThan(2000);
  }
});

for (const largeur of [390, 1440]) {
  test(`12 ressources aux noms de 63 caractères à ${largeur} px : aucun débordement, chevauchement ni cible sous 44 px`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 900 });
    await page.goto(URL_OUTIL);
    await champ(page).fill(douze());
    await expect(resultat(page).locator('.routes section h2').first()).toHaveText(nom(0));
    await page.locator('[data-infra] details summary').click();
    const deborde = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(deborde).toBe(false);
    // Aucun texte coupé hors de sa boîte, aucun chevauchement dans une section.
    const defauts = await page.evaluate(() => {
      const sortie: string[] = [];
      for (const section of document.querySelectorAll('.routes section')) {
        const blocs = [...section.querySelectorAll<HTMLElement>(':scope > *, .deps li, .split > .node')];
        for (const b of blocs) if (b.scrollWidth > b.clientWidth + 1) sortie.push(`déborde : ${b.textContent?.slice(0, 40)}`);
        const directs = [...section.querySelectorAll<HTMLElement>(':scope > *:not(ul), .deps li')].map((b) => b.getBoundingClientRect());
        for (let i = 0; i < directs.length; i++)
          for (let j = i + 1; j < directs.length; j++) {
            const a = directs[i];
            const c = directs[j];
            if (a.left < c.right - 1 && a.right > c.left + 1 && a.top < c.bottom - 1 && a.bottom > c.top + 1) sortie.push(`chevauchement ${i}/${j}`);
          }
      }
      return sortie;
    });
    expect(defauts).toEqual([]);
    const tropPetit = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('main button, main a, main summary, main textarea')]
        .filter((el) => el.offsetParent !== null)
        .map((el) => ({ t: el.textContent?.trim().slice(0, 30), r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.height < 44 || r.width < 44)
        .map(({ t, r }) => `${t} ${Math.round(r.width)}x${Math.round(r.height)}`),
    );
    expect(tropPetit).toEqual([]);
  });
}

test('clavier : Tab atteint le champ, le dépôt, puis les exports et la lecture', async ({ page }) => {
  await page.goto(URL_OUTIL);
  await champ(page).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Choisir un fichier : Manifest Kubernetes ou fichier Compose' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Télécharger le SVG' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Copier le texte Mermaid' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-infra] details')).toHaveAttribute('open', '');
});

test('aucune violation de CSP ni requête réseau pendant la saisie, le dépôt et les exports', async ({ page }) => {
  await capturerCopie(page);
  const violations: string[] = [];
  page.on('console', (m) => {
    if (/Content Security Policy|Content-Security-Policy|Refused to/i.test(m.text())) violations.push(m.text());
  });
  await page.goto(URL_OUTIL);
  await page.waitForLoadState('networkidle');
  const requetes: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith('blob:') && !r.url().startsWith('data:')) requetes.push(`${r.method()} ${r.url()}`);
  });
  await champ(page).fill(douze());
  await expect(resultat(page).locator('.routes section h2').first()).toHaveText(nom(0));
  await page.locator('[data-depot="manifest"] input[type="file"]').setInputFiles({
    name: 'compose.yaml',
    mimeType: 'application/yaml',
    buffer: Buffer.from('services:\n  web:\n    image: nginx\n'),
  });
  await expect(resultat(page).locator('.bar small').first()).toHaveText('Compose. Réseau : default');
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Télécharger le PNG' }).click()]);
  await page.getByRole('button', { name: 'Copier le texte Mermaid' }).click();
  // Le Worker est un fichier du site : chargé une fois, depuis la même origine.
  expect(requetes.filter((r) => !/\/_astro\/.*\.js$/.test(r))).toEqual([]);
  expect(violations).toEqual([]);
});
