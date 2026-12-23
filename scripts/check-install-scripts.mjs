// Vérifie que seuls des paquets connus et de confiance exécutent un script
// d'installation (postinstall) — docs/securite.md section 4. La liste des
// scripts autorisés est tenue ici, à jour avec le lockfile.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Scripts d'installation autorisés : binaires natifs (napi, esbuild, rollup,
// sharp) et dépendance macOS optionnelle. Tout autre paquet qui s'installe par
// un script est refusé.
const AUTORISES = new Set([
  'esbuild',
  'sharp',
  '@rollup/rollup',
  '@astrojs/compiler-binding',
  '@astrojs/compiler-binding-linux-x64-gnu',
  '@astrojs/compiler-binding-linux-x64-musl',
  '@astrojs/compiler-binding-linux-arm64-gnu',
  '@astrojs/compiler-binding-linux-arm64-musl',
  '@bruits/satteri-linux-x64-gnu',
  '@bruits/satteri-linux-x64-musl',
  '@bruits/satteri-linux-arm64-gnu',
  '@bruits/satteri-linux-arm64-musl',
  'fsevents',
]);

const lock = JSON.parse(readFileSync(resolve(root, 'package-lock.json'), 'utf8'));
const paquets = lock.packages ?? {};

const avecScripts = Object.entries(paquets)
  .filter(([, v]) => v.hasInstallScript)
  .map(([k]) => k.replace(/^node_modules\//, ''));

const nonAutorises = avecScripts.filter((nom) => !AUTORISES.has(nom));

if (nonAutorises.length) {
  console.error('Scripts d\u2019installation non autorisés :');
  for (const n of nonAutorises) console.error(`  - ${n}`);
  process.exit(1);
}
console.log(`Scripts d'installation : ${avecScripts.length} paquet(s), tous autorisés.`);
