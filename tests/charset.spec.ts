import { expect, test } from '@playwright/test';

// ADR-0001 / v1.1 : chaque type de texte servi porte `charset=utf-8`, pour que
// WebKit (iPhone) et les lecteurs n'interprètent jamais un encodage par défaut.
// Teste contre le conteneur nginx (le `charset utf-8;` de docker/nginx.conf).
const CHARSET = /charset=utf-8/i;

async function contentType(req: import('@playwright/test').APIRequestContext, url: string): Promise<string> {
  const res = await req.get(url);
  expect(res.status(), `${url} → ${res.status()}`).toBe(200);
  return res.headers()['content-type'] ?? '';
}

test('chaque type de texte servi porte charset=utf-8', async ({ request, page }) => {
  // text/html : la page d'accueil.
  expect(await contentType(request, '/')).toMatch(/^text\/html;/);
  expect(await contentType(request, '/')).toMatch(CHARSET);

  // application/xml : le sitemap (nginx sert le .xml en text/xml par défaut).
  const xml = await contentType(request, '/sitemap.xml');
  expect(xml).toMatch(/^text\/xml;/);
  expect(xml).toMatch(CHARSET);

  // text/plain : llms.txt, robots.txt et les notices tierces.
  for (const url of ['/llms.txt', '/robots.txt', '/third-party-notices.txt']) {
    const ct = await contentType(request, url);
    expect(ct, url).toMatch(/^text\/plain;/);
    expect(ct, url).toMatch(CHARSET);
  }

  // application/javascript et text/css : les actifs hachés, découverts dans le
  // HTML de l'accueil (le nom change à chaque build).
  await page.goto('/');
  const js = await page.locator('script[src^="/_astro/"]').first().getAttribute('src');
  const css = await page.locator('link[rel="stylesheet"][href^="/_astro/"]').first().getAttribute('href');
  expect(js).toBeTruthy();
  expect(css).toBeTruthy();
  const ctJs = await contentType(request, js!);
  expect(ctJs).toMatch(/^application\/javascript;/);
  expect(ctJs).toMatch(CHARSET);
  const ctCss = await contentType(request, css!);
  expect(ctCss).toMatch(/^text\/css;/);
  expect(ctCss).toMatch(CHARSET);
});
