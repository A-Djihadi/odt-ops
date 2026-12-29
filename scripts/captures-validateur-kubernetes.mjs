import { webkit } from '@playwright/test';
import { readFileSync } from 'node:fs';
// Captures WebKit 390 et 1440, clair et sombre, de la page du validateur Kubernetes.
const sortie = process.argv[2] ?? '/tmp';
const b = await webkit.launch();
for (const [l, h] of [[390, 844], [1440, 900]]) {
  for (const mode of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: { width: l, height: h }, colorScheme: mode, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    await p.goto(`${process.env.BASE_URL ?? 'http://127.0.0.1:8080'}/outils/validateur-kubernetes/`);
    await p.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
    await p.screenshot({ path: `${sortie}/validateur-kubernetes-${mode}-${l}.png` });
    await p.screenshot({ path: `${sortie}/validateur-kubernetes-${mode}-${l}-complet.png`, fullPage: true });
    await ctx.close();
  }
}
await b.close();
console.log('ok', sortie);
