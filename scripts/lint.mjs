// Lint maison (ADR-0011, tickets 1 et 2) :
//  - refuse eval, new Function, innerHTML/outerHTML/insertAdjacentHTML, document.write ;
//  - refuse fetch en dehors du chargeur de données du site (aucun en v1) ;
//  - refuse une couleur, une police ou une taille de texte écrites en dur hors
//    de src/styles/tokens.css (généré depuis design/relais/tokens.json).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, resolve, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
// Cible analysée : argument 1, sinon src/. Permet de tester le lint sur un
// dossier fautif (le lint doit échouer sur une couleur en dur).
const target = process.argv[2] ? resolve(process.argv[2]) : resolve(root, 'src');

const JS_FORBIDDEN = [
  { re: /\beval\s*\(/, name: 'eval(' },
  { re: /\bnew\s+Function\b/, name: 'new Function' },
  { re: /\.innerHTML\s*=/, name: '.innerHTML =' },
  { re: /\.outerHTML\s*=/, name: '.outerHTML =' },
  { re: /insertAdjacentHTML\s*\(/, name: 'insertAdjacentHTML(' },
  { re: /document\.write\s*\(/, name: 'document.write(' },
  { re: /\bfetch\s*\(/, name: 'fetch(' },
];

// Fichiers de données du site autorisés à faire fetch (aucun en v1).
const FETCH_ALLOWED = [];

const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|hsl)a?\(/;
const FONT_SIZE_RE = /font-size\s*:\s*[^;]*\d+(?:px|em|rem|vw|vh|ch|%)/;
const FONT_FAMILY_RE = /font-family\s*:\s*(?!\s*var\()/;

// generes : validateurs Ajv compilés au build (scripts/schemas-kubernetes.mjs).
const SKIP_DIRS = new Set(['node_modules', 'dist', '.astro', '.git', 'public', 'generes']);
const SKIP_FILES = new Set(['tokens.css']);

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) {
      if (!SKIP_DIRS.has(entry)) yield* walk(p);
    } else {
      yield p;
    }
  }
}

function lines(text) {
  return text.split('\n');
}

const failures = [];

for (const file of walk(target)) {
  const rel = relative(root, file);
  if (SKIP_FILES.has(file.split('/').pop())) continue;
  const isMarkup = file.endsWith('.css') || file.endsWith('.astro');
  const isCode = /\.(ts|tsx|js|mjs|astro)$/.test(file);
  if (!isMarkup && !isCode) continue;

  const text = readFileSync(file, 'utf8');

  if (isCode) {
    for (const { re, name } of JS_FORBIDDEN) {
      let i = 0;
      for (const [n, line] of lines(text).entries()) {
        const match = line.match(re);
        if (match) {
          const allowed = name === 'fetch(' && FETCH_ALLOWED.includes(rel);
          if (!allowed) {
            failures.push(`${rel}:${n + 1}: ${name} interdit`);
            i += 1;
          }
        }
      }
      if (i > 50) break; // assez de preuves
    }
  }

  if (isMarkup) {
    // Couleurs, tailles de texte et polices en dur, hors tokens.css (généré).
    for (const [n, line] of lines(text).entries()) {
      if (COLOR_RE.test(line) || FONT_SIZE_RE.test(line) || FONT_FAMILY_RE.test(line)) {
        failures.push(`${rel}:${n + 1}: couleur/taille/police en dur`);
      }
    }
  }
}

if (failures.length) {
  for (const f of failures) console.error(f);
  console.error(`\nlint: ${failures.length} violation(s)`);
  process.exit(1);
}
console.log('lint: aucune violation');
