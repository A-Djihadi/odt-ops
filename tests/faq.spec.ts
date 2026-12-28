import { expect, test, type Page } from '@playwright/test';

// FAQ en menu dépliant : les questions de la fiche (fiche.faq) deviennent des
// <details>/<summary> natifs, sans JavaScript. À l'arrivée chaque question est
// visible et sa réponse masquée ; le clic, Entrée et Espace ouvrent/ferment ;
// ouvrir une question n'en ferme pas une autre ; le summary fait au moins 44 px
// et la page ne défile jamais horizontalement. Le HTML servi contient toutes
// les réponses et le JSON-LD FAQPage porte exactement les mêmes questions.

const PAGES = [
  '/outils/calculateur-cidr/',
  '/outils/cron-explique/',
  '/outils/decodeur-jwt/',
  '/outils/comparateur-textes/',
  '/github-actions/',
  '/gitlab-ci/',
];

interface EntreeFaq {
  name: string;
  text: string;
}

async function faqJsonLd(page: Page): Promise<EntreeFaq[]> {
  const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(scripts.length).toBeGreaterThan(0);
  const graphe = JSON.parse(scripts[0])['@graph'] as any[];
  const faq = graphe.find((n) => n['@type'] === 'FAQPage');
  expect(faq).toBeTruthy();
  return faq.mainEntity.map((q: any) => ({ name: q.name, text: q.acceptedAnswer.text }));
}

async function pasDeDefilement(page: Page): Promise<void> {
  const deborde = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(deborde).toBe(false);
}

for (const largeur of [390, 1440]) {
  test.describe(`FAQ dépliante à ${largeur} px`, () => {
    for (const url of PAGES) {
      test(`${url} — fermée par défaut, s'ouvre au clic et au clavier`, async ({ page }) => {
        await page.setViewportSize({ width: largeur, height: 900 });
        await page.goto(url);
        await page.waitForLoadState('networkidle');

        const json = await faqJsonLd(page);
        const details = page.locator('article details.faq');
        await expect(details).toHaveCount(json.length);

        // À l'arrivée : question visible, réponse masquée, rien d'ouvert.
        for (let i = 0; i < json.length; i++) {
          const d = details.nth(i);
          await expect(d).not.toHaveAttribute('open');
          await expect(d.locator('summary')).toBeVisible();
          await expect(d.locator('summary h2')).toHaveText(json[i].name);
          await expect(d.locator('> p')).not.toBeVisible();
        }

        // Chaque summary atteint au moins la hauteur tactile de 44 px.
        for (let i = 0; i < json.length; i++) {
          const boite = await details.nth(i).locator('summary').boundingBox();
          expect(boite).not.toBeNull();
          expect(boite!.height).toBeGreaterThanOrEqual(44);
        }

        // Un clic ouvre, un second ferme.
        const premiere = details.first();
        await premiere.locator('summary').click();
        await expect(premiere).toHaveAttribute('open', '');
        await expect(premiere.locator('> p')).toBeVisible();
        await premiere.locator('summary').click();
        await expect(premiere).not.toHaveAttribute('open');
        await expect(premiere.locator('> p')).not.toBeVisible();

        // Entrée et Espace font de même au clavier.
        await premiere.locator('summary').focus();
        await page.keyboard.press('Enter');
        await expect(premiere).toHaveAttribute('open', '');
        await page.keyboard.press('Enter');
        await expect(premiere).not.toHaveAttribute('open');
        await page.keyboard.press('Space');
        await expect(premiere).toHaveAttribute('open', '');

        // Ouvrir une question ne ferme pas les autres.
        await details.nth(1).locator('summary').click();
        await expect(details.nth(1)).toHaveAttribute('open', '');
        await expect(premiere).toHaveAttribute('open', '');

        await pasDeDefilement(page);
      });
    }
  });
}

test('sans JavaScript : toutes les réponses sont dans le HTML servi', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  for (const url of PAGES) {
    await page.goto(url);
    const json = await faqJsonLd(page);
    const corps = await page.locator('article').textContent();
    for (const q of json) {
      expect(corps, `question manquante sur ${url}`).toContain(q.name);
      expect(corps, `réponse manquante sur ${url}`).toContain(q.text);
    }
  }
  await context.close();
});
