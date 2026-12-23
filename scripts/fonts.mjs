// Copie les polices WOFF2 de design/fonts/ vers public/fonts/ (servies par le
// site). Les fichiers de design/ restent la source ; public/fonts/ est généré.
import { cpSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'design/fonts');
const destination = resolve(root, 'public/fonts');
mkdirSync(destination, { recursive: true });
cpSync(source, destination, { filter: (src) => src.endsWith('.woff2') });
console.log('polices copiées vers public/fonts/');
