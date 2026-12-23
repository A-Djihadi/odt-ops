import { expect, test } from '@playwright/test';

test('diag ci fonts', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') violations.push(m.text());
  });
  await page.goto('/outils/cron-explique/');

  // 1. What does document.fonts report?
  const fontsInfo = await page.evaluate(() => ({
    size: document.fonts.size,
    status: document.fonts.status,
    faces: [...document.fonts].map((f) => ({ family: f.family, weight: f.weight, status: f.status })),
  }));
  console.log('DIAG FONTS INFO', JSON.stringify(fontsInfo));

  // 2. Try document.fonts.load with per-face error capture.
  const familles = [
    { famille: 'ODT Sans', poids: '400' },
    { famille: 'ODT Sans', poids: '700' },
    { famille: 'JetBrains Mono', poids: '400' },
  ];
  const loadResults = await page.evaluate(async (f) => {
    return Promise.all(
      f.map(async (x) => {
        try {
          const faces = await document.fonts.load(`${x.poids} 16px "${x.famille}"`);
          return { famille: x.famille, poids: x.poids, ok: true, statuses: faces.map((face) => face.status) };
        } catch (e) {
          return { famille: x.famille, poids: x.poids, ok: false, err: String(e) };
        }
      }),
    );
  }, familles);
  console.log('DIAG LOAD', JSON.stringify(loadResults));

  // 3. Direct fetch from the page (in-browser fetch, same origin).
  const fetchResult = await page.evaluate(async () => {
    try {
      const res = await fetch('/fonts/ODTSans-Regular.woff2');
      const buf = await res.arrayBuffer();
      return { ok: res.ok, status: res.status, ct: res.headers.get('content-type'), size: buf.byteLength };
    } catch (e) {
      return { ok: false, err: String(e) };
    }
  });
  console.log('DIAG FETCH', JSON.stringify(fetchResult));

  // 4. request.get (Playwright request context).
  const req = await page.request.get('/fonts/ODTSans-Regular.woff2');
  console.log('DIAG REQUEST', JSON.stringify({ status: req.status(), ct: req.headers()['content-type'], size: (await req.body()).length }));

  console.log('DIAG VIOLATIONS', JSON.stringify(violations));
  expect(true).toBe(true);
});
