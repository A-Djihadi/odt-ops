// Génère src/styles/tokens.css depuis design/relais/tokens.json.
// Ne jamais modifier le fichier généré : modifier tokens.json puis relancer.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const tokensPath = resolve(root, 'design/relais/tokens.json');
const outPath = resolve(root, 'src/styles/tokens.css');

export function generate(data) {
  const lines = ['/* Généré par scripts/tokens.mjs — modifier design/relais/tokens.json. */'];
  for (const face of data.fonts) {
    const family = data.base[face.family].split(',')[0].replaceAll('"', '');
    lines.push(
      `@font-face { font-family: ${family}; font-weight: ${face.weight}; ` +
        `src: url("/fonts/${face.file}") format("woff2"); font-display: swap; }`,
    );
  }
  lines.push(':root {');
  lines.push(`  color-scheme: ${data.scheme};`);
  for (const [key, value] of Object.entries({ ...data.base, ...data.light })) {
    lines.push(`  --${key}: ${value};`);
  }
  lines.push('}');
  lines.push('@media (prefers-color-scheme: dark) {');
  lines.push('  :root {');
  for (const [key, value] of Object.entries(data.dark)) {
    lines.push(`    --${key}: ${value};`);
  }
  lines.push('  }');
  lines.push('}');
  return `${lines.join('\n')}\n`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const data = JSON.parse(readFileSync(tokensPath, 'utf8'));
  writeFileSync(outPath, generate(data));
}
