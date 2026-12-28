import { describe, expect, it } from 'vitest';
import { differencier, decouperMots } from './diff.ts';

// Différence de suites (lignes ou mots) : plus longue sous-suite commune sur
// les petits écarts, ancres uniques (patience) sur les grands, et repli
// « tout retiré, tout ajouté » quand rien ne correspond. Jamais quadratique
// sur deux textes très différents.

const appliquer = (a: string[], b: string[]) => {
  const ops = differencier(a, b);
  const avant = ops.filter((o) => o.type !== 'ajout').map((o) => a[o.a!]);
  const apres = ops.filter((o) => o.type !== 'retrait').map((o) => b[o.b!]);
  return { ops, avant, apres };
};

describe('differencier', () => {
  it('rend une ligne modifiée comme un retrait suivi d’un ajout', () => {
    const { ops } = appliquer(['a', 'b', 'c'], ['a', 'x', 'c']);
    expect(ops.map((o) => o.type)).toEqual(['egal', 'retrait', 'ajout', 'egal']);
  });

  it('reconstruit exactement les deux suites', () => {
    const a = 'le chat dort sur le tapis rouge du salon'.split(' ');
    const b = 'le chien dort sous le tapis du grand salon'.split(' ');
    const { avant, apres, ops } = appliquer(a, b);
    expect(avant).toEqual(a);
    expect(apres).toEqual(b);
    expect(ops.filter((o) => o.type === 'egal').length).toBe(6);
  });

  it('gère une suite vide de chaque côté', () => {
    expect(differencier([], ['a']).map((o) => o.type)).toEqual(['ajout']);
    expect(differencier(['a'], []).map((o) => o.type)).toEqual(['retrait']);
    expect(differencier([], [])).toEqual([]);
  });

  it('reste rapide sur 40 000 lignes toutes différentes', () => {
    const a = Array.from({ length: 40_000 }, (_, i) => `avant ${i} ${'x'.repeat(i % 30)}`);
    const b = Array.from({ length: 40_000 }, (_, i) => `apres ${i} ${'y'.repeat(i % 30)}`);
    const debut = performance.now();
    const { avant, apres } = appliquer(a, b);
    expect(performance.now() - debut).toBeLessThan(1500);
    expect(avant).toEqual(a);
    expect(apres).toEqual(b);
  });

  it('reste rapide sur des lignes répétées sans ancre unique', () => {
    const a = Array.from({ length: 20_000 }, (_, i) => (i % 2 ? '}' : '{'));
    const b = Array.from({ length: 20_000 }, (_, i) => (i % 3 ? '}' : '{'));
    const debut = performance.now();
    const { avant, apres } = appliquer(a, b);
    expect(performance.now() - debut).toBeLessThan(1500);
    expect(avant).toEqual(a);
    expect(apres).toEqual(b);
  });
});

describe('decouperMots', () => {
  it('sépare mots, espaces et ponctuation, sans rien perdre', () => {
    const t = 'replicas:  2, éte\u0301';
    const mots = decouperMots(t);
    expect(mots.join('')).toBe(t);
    expect(mots).toContain('replicas');
    expect(mots).toContain('  ');
    expect(mots).toContain('2');
  });

  it('un nombre à points, avec suffixe éventuel, est un seul mot', () => {
    for (const v of ['1.4.2', 'v1.4.2-rc1', '10.0.0.1', '0.5Gi']) expect(decouperMots(`image: api:${v} fin`)).toContain(v);
    expect(decouperMots('fin de phrase.')).toEqual(['fin', ' ', 'de', ' ', 'phrase', '.']);
    expect(decouperMots('a.b')).toEqual(['a', '.', 'b']);
  });
});
