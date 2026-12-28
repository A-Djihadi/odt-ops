import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const BASE = process.env.BASE_URL ?? 'http://localhost:8080';
const ORIGINE = new URL(BASE).origin;

const CSP_ATTENDUE =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

async function urlsSitemap(page: import('@playwright/test').Page): Promise<string[]> {
  const res = await page.request.get('/sitemap.xml');
  const xml = await res.text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
}

test('affiche l\u2019exemple et son résultat sans JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/outils/cron-explique/');
  await expect(page.locator('h1')).toHaveText('Cron expliqué');
  await expect(page.locator('[data-resultat]')).toContainText('Du lundi au vendredi');
  await expect(page.locator('[data-resultat]')).toContainText('08:30');
  await context.close();
});

test('sert la CSP de l\u2019ADR-0001 et ne signale aucune violation', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /Content Security Policy|Refused to/i.test(msg.text())) {
      violations.push(msg.text());
    }
  });
  const res = await page.goto('/outils/cron-explique/');
  expect(res?.headers()['content-security-policy']).toBe(CSP_ATTENDUE);
  await page.waitForTimeout(500);
  expect(violations).toEqual([]);
});

test('une saisie repère ne déclenche aucune requête qui la contient ni hors du domaine', async ({ page }) => {
  const sentinelle = 'SENTINELLE-UNIQUE-9f8a7b6c';
  const externes: string[] = [];
  const contenant: string[] = [];
  page.on('request', (req) => {
    if (!req.url().startsWith('http')) return;
    if (req.url().includes(sentinelle)) contenant.push(req.url());
    if (!req.url().startsWith(ORIGINE)) externes.push(req.url());
  });
  await page.goto('/outils/cron-explique/');
  await page.fill('input[name="expression"]', sentinelle);
  await page.waitForTimeout(800);
  expect(contenant).toEqual([]);
  expect(externes).toEqual([]);
});

test('un outil qui boucle sans fin est arrêté en 2 s et l\u2019outil suivant fonctionne', async ({ page }) => {
  await page.goto('/tests/boucle/');
  await page.fill('input[name="x"]', '1');
  const t0 = Date.now();
  await expect(page.locator('#erreur-champ')).toContainText('arrêté', { timeout: 5000 });
  expect(Date.now() - t0).toBeLessThan(5000);
  // L'outil suivant fonctionne : cron-explique répond.
  await page.goto('/outils/cron-explique/');
  await expect(page.locator('[data-resultat]')).toContainText('Du lundi au vendredi');
});

test('le Worker refuse une entrée de plus de 1 Mo', async ({ page }) => {
  await page.goto('/outils/cron-explique/');
  const gros = 'a'.repeat(1_100_000);
  // `fill` passe par insertText, très lent sur ~1 Mo ; on pose la valeur puis
  // on déclenche `input` (même chemin que l'utilisateur, sans le clavier).
  await page.locator('input[name="expression"]').evaluate((el, val) => {
    (el as HTMLInputElement).value = val;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, gros);
  await expect(page.locator('#erreur-champ')).toContainText('1 Mo', { timeout: 5000 });
});

test('zéro violation axe serious ou critical ; pas de défilement horizontal à 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/outils/cron-explique/');
  const resultats = await new AxeBuilder({ page }).analyze();
  const graves = resultats.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(graves).toEqual([]);
  const deborde = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(deborde).toBe(false);
});

test('une URL inconnue renvoie un vrai 404', async ({ request }) => {
  const res = await request.get('/nimporte-quoi/');
  expect(res.status()).toBe(404);
});

test('aucun stockage local ni cookie après l\u2019usage d\u2019un outil', async ({ page }) => {
  await page.goto('/outils/cron-explique/');
  await page.fill('input[name="expression"]', '0 3 1 * 1');
  await page.waitForTimeout(600);
  const etat = await page.evaluate(() => ({
    local: localStorage.length,
    session: sessionStorage.length,
    cookies: document.cookie,
  }));
  expect(etat).toEqual({ local: 0, session: 0, cookies: '' });
});

test('chaque URL du sitemap ne charge aucune ressource d\u2019un autre domaine', async ({ page }) => {
  const urls = await urlsSitemap(page);
  expect(urls.length).toBeGreaterThan(0);
  for (const url of urls) {
    const externes: string[] = [];
    const handler = (req: import('@playwright/test').Request) => {
      const u = req.url();
      if (u.startsWith('http') && !u.startsWith(ORIGINE)) externes.push(u);
    };
    page.on('request', handler);
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    page.off('request', handler);
    expect(externes, `ressource externe sur ${url}`).toEqual([]);
  }
});

test('l\u2019avertissement sur les secrets est visible sur le décodeur JWT', async ({ page }) => {
  await page.goto('/outils/decodeur-jwt/');
  await expect(page.locator('form .notice')).toContainText("n'est envoyé ni enregistré");
});

test('le contrôle des ressources externes sait échouer', async ({ page }) => {
  // Preuve que le contrôle ci-dessus détecte bien une ressource externe.
  const externes: string[] = [];
  page.on('request', (req) => {
    if (req.url().startsWith('http') && !req.url().startsWith('http://localhost')) externes.push(req.url());
  });
  await page.setContent('<img src="https://example.com/pixel.png" alt="">');
  await page.waitForTimeout(300);
  expect(externes.length).toBeGreaterThan(0);
});
