// Génère public/third-party-notices.txt : licences des bibliothèques embarquées
// et des polices, servies par le site (ADR-0010).
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const outPath = resolve(root, 'public/third-party-notices.txt');

// Bibliothèques livrées dans le JavaScript du site (dépendances d'exécution).
const packages = ['@dagrejs/dagre', '@dagrejs/graphlib', 'sortablejs', 'yaml'];

function readLicense(pkg) {
  const dir = resolve(root, 'node_modules', pkg);
  for (const name of ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'LICENCE']) {
    const p = join(dir, name);
    if (existsSync(p)) return readFileSync(p, 'utf8');
  }
  return null;
}

function packageLicenseName(pkg) {
  const pkgPath = join(root, 'node_modules', pkg, 'package.json');
  if (existsSync(pkgPath)) {
    const { license, version } = JSON.parse(readFileSync(pkgPath, 'utf8'));
    const name = typeof license === 'string' ? license : license?.type ?? 'voir le paquet';
    return `${pkg}@${version} — ${name}`;
  }
  return pkg;
}

export function generate() {
  const parts = ['ODT Ops — avis de licence des logiciels et polices tiers', ''];
  for (const pkg of packages) {
    parts.push('='.repeat(70), packageLicenseName(pkg), '='.repeat(70), '');
    const text = readLicense(pkg);
    parts.push(text ? text.trimEnd() : 'Licence non trouvée dans le paquet installé.');
    parts.push('', '');
  }
  parts.push('='.repeat(70), 'Polices de caractères (SIL Open Font License 1.1)', '='.repeat(70), '');
  const fontsDir = resolve(root, 'design/fonts');
  for (const file of readdirSync(fontsDir).filter((f) => f.endsWith('.txt')).sort()) {
    parts.push(`# ${file}`, '');
    parts.push(readFileSync(join(fontsDir, file), 'utf8').trimEnd());
    parts.push('', '');
  }
  return parts.join('\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeFileSync(outPath, generate());
}
