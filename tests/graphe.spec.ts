import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('la brique graphe rend un SVG, un équivalent texte, sans violation CSP', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && /Content Security Policy|Refused to/i.test(m.text())) violations.push(m.text());
  });
  await page.goto('/tests/graphe/');
  const svg = page.locator('#schema svg.graphe');
  await expect(svg).toHaveCount(1);
  await expect(page.locator('section ul li').first()).toBeVisible();
  await expect(page.locator('pre code')).toContainText('graph LR');
  await page.waitForTimeout(300);
  expect(violations).toEqual([]);
});

test('télécharge un SVG non vide et un PNG aux bonnes dimensions', async ({ page }) => {
  await page.goto('/tests/graphe/');
  const largeurSvg = Number(await page.locator('#schema svg').getAttribute('width'));
  const hauteurSvg = Number(await page.locator('#schema svg').getAttribute('height'));

  const [dlSvg] = await Promise.all([page.waitForEvent('download'), page.click('#telecharger-svg')]);
  const cheminSvg = await dlSvg.path();
  const contenuSvg = readFileSync(cheminSvg!, 'utf8');
  expect(contenuSvg.length).toBeGreaterThan(0);
  expect(contenuSvg).toContain('<svg');

  const [dlPng] = await Promise.all([page.waitForEvent('download'), page.click('#telecharger-png')]);
  const cheminPng = await dlPng.path();
  const octets = readFileSync(cheminPng!);
  expect(octets.length).toBeGreaterThan(0);
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  expect(octets.subarray(0, 8).equals(signature)).toBe(true);
  const largeurPng = octets.readUInt32BE(16);
  const hauteurPng = octets.readUInt32BE(20);
  expect(largeurPng).toBe(largeurSvg);
  expect(hauteurPng).toBe(hauteurSvg);
});
