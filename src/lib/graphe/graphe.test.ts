import { describe, expect, it } from 'vitest';
import { disposer, versSvg, versMermaid, equivalentTexte, MAX_NŒUDS } from './index.ts';
import type { Graphe, Noeud, Lien } from '../types.ts';

function boites(d: ReturnType<typeof disposer>): { x1: number; y1: number; x2: number; y2: number }[] {
  return d.noeuds.map((n) => ({
    x1: n.x - n.largeur / 2,
    y1: n.y - n.hauteur / 2,
    x2: n.x + n.largeur / 2,
    y2: n.y + n.hauteur / 2,
  }));
}

function chevauchement(a: { x1: number; y1: number; x2: number; y2: number }, b: { x1: number; y1: number; x2: number; y2: number }): boolean {
  return a.x1 < b.x2 - 0.5 && a.x2 > b.x1 + 0.5 && a.y1 < b.y2 - 0.5 && a.y2 > b.y1 + 0.5;
}

describe('brique graphe', () => {
  it('trois nœuds en ligne : positions croissantes, aucun chevauchement, SVG déterministe', () => {
    const g: Graphe = {
      sens: 'TB',
      noeuds: [
        { id: 'a', titre: 'A', genre: 'noeud' },
        { id: 'b', titre: 'B', genre: 'noeud' },
        { id: 'c', titre: 'C', genre: 'noeud' },
      ],
      liens: [
        { de: 'a', vers: 'b' },
        { de: 'b', vers: 'c' },
      ],
      groupes: [],
    };
    const d = disposer(g);
    const ys = d.noeuds.map((n) => n.y);
    expect(ys[0]).toBeLessThan(ys[1]);
    expect(ys[1]).toBeLessThan(ys[2]);
    const b = boites(d);
    for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) expect(chevauchement(b[i], b[j])).toBe(false);
    expect(versSvg(d)).toBe(versSvg(disposer(g)));
  });

  it('douze services de microservices-demo : aucun chevauchement', () => {
    const services = [
      'frontend', 'cartservice', 'productcatalogservice', 'currencyservice', 'paymentservice',
      'shippingservice', 'emailservice', 'checkoutservice', 'recommendationservice', 'adservice',
      'redis-cart', 'loadgenerator',
    ];
    const noeuds: Noeud[] = services.map((s) => ({ id: s, titre: s, genre: 'noeud' }));
    const liens: Lien[] = [
      { de: 'frontend', vers: 'cartservice' },
      { de: 'frontend', vers: 'productcatalogservice' },
      { de: 'frontend', vers: 'currencyservice' },
      { de: 'frontend', vers: 'paymentservice' },
      { de: 'frontend', vers: 'shippingservice' },
      { de: 'frontend', vers: 'emailservice' },
      { de: 'frontend', vers: 'checkoutservice' },
      { de: 'frontend', vers: 'recommendationservice' },
      { de: 'frontend', vers: 'adservice' },
      { de: 'cartservice', vers: 'redis-cart' },
      { de: 'recommendationservice', vers: 'productcatalogservice' },
      { de: 'loadgenerator', vers: 'frontend' },
    ];
    const d = disposer({ sens: 'LR', noeuds, liens, groupes: [] });
    const b = boites(d);
    for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) expect(chevauchement(b[i], b[j])).toBe(false);
  });

  it('un titre piégé s\u2019affiche en texte dans le SVG et dans Mermaid', () => {
    const g: Graphe = {
      sens: 'LR',
      noeuds: [{ id: 'x', titre: '<script>alert(1)</script>', genre: 'noeud' }],
      liens: [],
      groupes: [],
    };
    const svg = versSvg(disposer(g));
    expect(svg).not.toContain('<script>alert');
    expect(svg).toContain('&lt;script&gt;');
    const md = versMermaid(g);
    expect(md).toContain('&lt;script&gt;');
    expect(md).not.toContain('<script>alert');
  });

  it('SVG sans style= ni <style>', () => {
    const g: Graphe = {
      sens: 'LR',
      noeuds: [
        { id: 'a', titre: 'A', genre: 'noeud', detail: 'détail' },
        { id: 'b', titre: 'B', genre: 'gate' },
      ],
      liens: [{ de: 'a', vers: 'b', libelle: 'x' }],
      groupes: [],
    };
    const svg = versSvg(disposer(g));
    expect(svg).not.toContain('style=');
    expect(svg).not.toContain('<style');
  });

  it('équivalent texte présent et 301 nœuds refusés', () => {
    const g: Graphe = {
      sens: 'LR',
      noeuds: [
        { id: 'a', titre: 'A', genre: 'noeud' },
        { id: 'b', titre: 'B', genre: 'noeud' },
      ],
      liens: [{ de: 'a', vers: 'b' }],
      groupes: [],
    };
    expect(equivalentTexte(g).length).toBeGreaterThan(0);

    const gros: Graphe = {
      sens: 'LR',
      noeuds: Array.from({ length: MAX_NŒUDS + 1 }, (_, i) => ({ id: `n${i}`, titre: `N${i}`, genre: 'noeud' })),
      liens: [],
      groupes: [],
    };
    expect(() => disposer(gros)).toThrow('300');
  });
});
