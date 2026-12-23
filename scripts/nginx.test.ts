import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// v1.1 : le charset doit être déclaré pour chaque type de texte que le site
// peut servir. Les types qui n'ont pas encore d'actif (json, svg, manifest)
// sont couverts ici, au niveau de la configuration, en plus du test e2e qui
// vérifie les types réellement servis contre le conteneur (tests/charset.spec.ts).
const TYPES_ATTENDUS = [
  'text/html',
  'text/css',
  'text/plain',
  'application/javascript',
  'application/json',
  'image/svg+xml',
  'application/manifest+json',
  'application/xml',
  'text/xml',
];

describe('docker/nginx.conf', () => {
  const config = readFileSync(resolve('docker/nginx.conf'), 'utf8');

  it('déclare charset utf-8', () => {
    expect(config).toMatch(/^\s*charset\s+utf-8\s*;/m);
  });

  it('liste les huit types de texte dans charset_types', () => {
    const m = config.match(/^\s*charset_types\s+([^;]+);/m);
    expect(m).toBeTruthy();
    const types = (m![1] ?? '').trim().split(/\s+/);
    for (const t of TYPES_ATTENDUS) {
      expect(types, `charset_types doit contenir ${t}`).toContain(t);
    }
    expect(types).toHaveLength(TYPES_ATTENDUS.length);
  });
});
