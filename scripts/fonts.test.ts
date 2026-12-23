import { mkdtempSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { copierPolices } from './fonts.mjs';

// Régression : cpSync avec un filter qui rejetait le répertoire racine ne
// copiait rien. Le site servait alors des 404 sur /fonts/ (CI rouge).
describe('copierPolices', () => {
  const dossiers: string[] = [];

  afterEach(() => {
    for (const d of dossiers) rmSync(d, { recursive: true, force: true });
    dossiers.length = 0;
  });

  function tempDir(): string {
    const d = mkdtempSync(join(tmpdir(), 'fonts-test-'));
    dossiers.push(d);
    return d;
  }

  it('copie les trois WOFF2 et ignore les licences', () => {
    const source = tempDir();
    const destination = join(tempDir(), 'public/fonts');
    mkdirSync(source, { recursive: true });
    for (const fichier of ['ODTSans-Regular.woff2', 'ODTSans-Bold.woff2', 'JetBrainsMono-Regular.woff2', 'Lato-LICENSE.txt', 'LICENSES.md']) {
      writeFileSync(join(source, fichier), 'x');
    }

    const copiees = copierPolices(source, destination);

    expect(copiees.sort()).toEqual(['JetBrainsMono-Regular.woff2', 'ODTSans-Bold.woff2', 'ODTSans-Regular.woff2']);
    expect(readdirSync(destination).sort()).toEqual(['JetBrainsMono-Regular.woff2', 'ODTSans-Bold.woff2', 'ODTSans-Regular.woff2']);
  });

  it('crée le dossier de destination s’il manque', () => {
    const source = tempDir();
    const destination = join(tempDir(), 'a/b/fonts');
    mkdirSync(source, { recursive: true });
    writeFileSync(join(source, 'une.woff2'), 'x');

    copierPolices(source, destination);

    expect(readdirSync(destination)).toEqual(['une.woff2']);
  });
});
