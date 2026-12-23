// Copie les polices WOFF2 de design/fonts/ vers public/fonts/ (servies par le
// site). Les fichiers de design/ restent la source ; public/fonts/ est généré.
// Ne jamais modifier public/fonts/ directement.
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** @param {string} source @param {string} destination @returns {string[]} */
export function copierPolices(source, destination) {
  mkdirSync(destination, { recursive: true });
  const copiees = [];
  for (const fichier of readdirSync(source)) {
    if (fichier.endsWith('.woff2')) {
      copyFileSync(resolve(source, fichier), resolve(destination, fichier));
      copiees.push(fichier);
    }
  }
  return copiees;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const source = resolve(root, 'design/fonts');
  const destination = resolve(root, 'public/fonts');
  copierPolices(source, destination);
  console.log('polices copiées vers public/fonts/');
}
