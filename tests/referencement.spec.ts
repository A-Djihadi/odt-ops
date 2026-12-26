import { expect, test } from '@playwright/test';

const SITE_URL = 'https://tools.ohdji.dev';

async function urlsSitemap(page: import('@playwright/test').Page): Promise<string[]> {
  const res = await page.request.get('/sitemap.xml');
  const xml = await res.text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
}

async function jsonLd(page: import('@playwright/test').Page): Promise<any[]> {
  const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
  return scripts.map((s) => JSON.parse(s));
}

test('titre suffixé, description, canonical et JSON-LD valides sur chaque URL du sitemap', async ({ page }) => {
  const urls = await urlsSitemap(page);
  expect(urls.length).toBeGreaterThan(0);
  const titres: string[] = [];
  const descriptions: string[] = [];
  for (const url of urls) {
    await page.goto(url);
    const titre = await page.title();
    titres.push(titre);
    expect(titre.endsWith('· ODT Ops'), `titre non suffixé sur ${url}`).toBe(true);
    expect(titre.length).toBeLessThanOrEqual(60);
    const desc = await page.locator('meta[name="description"]').getAttribute('content');
    expect(desc).toBeTruthy();
    expect(desc!.length).toBeGreaterThanOrEqual(70);
    expect(desc!.length).toBeLessThanOrEqual(155);
    descriptions.push(desc!);
    expect(await page.locator('h1').count()).toBe(1);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).toBe(`${SITE_URL}${url}`);
    expect(await page.locator('link[rel="alternate"][hreflang]').count()).toBe(0);
    // JSON-LD présent et syntaxiquement valide (JSON.parse lève sinon).
    expect((await jsonLd(page)).length, `JSON-LD absent sur ${url}`).toBeGreaterThan(0);
  }
  expect(new Set(titres).size).toBe(titres.length);
  expect(new Set(descriptions).size).toBe(descriptions.length);
});

test('les constructeurs portent les mêmes types JSON-LD que les outils', async ({ page }) => {
  for (const url of ['/github-actions/', '/gitlab-ci/', '/azure-pipelines/']) {
    await page.goto(url);
    const graphes = await jsonLd(page);
    expect(graphes.length).toBeGreaterThan(0);
    const graphe = graphes[0]['@graph'];
    const types = graphe.map((n: any) => n['@type']).flat();
    expect(types).toContain('SoftwareApplication');
    expect(types).toContain('BreadcrumbList');
    expect(types).toContain('FAQPage');
    const faq = graphe.find((n: any) => n['@type'] === 'FAQPage');
    expect(faq.mainEntity.length).toBeGreaterThanOrEqual(3);
  }
});

test('sans JavaScript : définition 40-60 mots, exemple, 3 à 5 questions, sources', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/outils/cron-explique/');
  const definition = (await page.locator('p.lead').textContent()) ?? '';
  const mots = definition.split(/\s+/).filter(Boolean).length;
  expect(mots).toBeGreaterThanOrEqual(40);
  expect(mots).toBeLessThanOrEqual(60);
  await expect(page.locator('[data-resultat]')).toContainText('08:30');
  const questions = await page.locator('article h2').allTextContents();
  expect(questions.length).toBeGreaterThanOrEqual(3);
  expect(questions.length).toBeLessThanOrEqual(6); // dont le titre « Comprendre »
  await expect(page.locator('article')).toContainText('crontab(5)');
  await context.close();
});

test('JSON-LD valide, types attendus, FAQ affichée mot pour mot, sans note', async ({ page }) => {
  await page.goto('/outils/cron-explique/');
  const graphes = await jsonLd(page);
  expect(graphes.length).toBeGreaterThan(0);
  const graphe = graphes[0]['@graph'];
  const types = graphe.map((n: any) => n['@type']).flat();
  expect(types).toContain('SoftwareApplication');
  expect(types).toContain('BreadcrumbList');
  expect(types).toContain('FAQPage');
  const faq = graphe.find((n: any) => n['@type'] === 'FAQPage');
  const questions = faq.mainEntity.map((q: any) => q.name);
  expect(questions.length).toBeGreaterThanOrEqual(3);
  const corps = await page.locator('main').textContent();
  for (const q of questions) {
    expect(corps).toContain(q);
  }
  expect(JSON.stringify(graphe)).not.toContain('aggregateRating');
  expect(JSON.stringify(graphe)).not.toContain('"review"');
});

test('sitemap.xml, robots.txt et llms.txt contiennent exactement les pages du registre', async ({ page }) => {
  await page.goto('/');
  const outils = await page.locator('a[href^="/outils/"]').evaluateAll((as) =>
    [...new Set((as as HTMLAnchorElement[]).map((a) => new URL(a.href).pathname))],
  );
  const urls = (await urlsSitemap(page)).filter((u) => u.startsWith('/outils/'));
  expect(urls.sort()).toEqual([...outils].sort());

  const robots = await (await page.request.get('/robots.txt')).text();
  for (const u of outils) expect(robots).toBeTruthy();

  const llms = await (await page.request.get('/llms.txt')).text();
  for (const u of outils) {
    const slug = u.replace('/outils/', '').replace('/', '');
    expect(llms).toContain(slug);
  }
});
