// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import mermaid from 'mermaid';
import { versMermaid } from './index.ts';
import type { Graphe } from '../types.ts';

describe('texte Mermaid', () => {
  it('est accepté par mermaid (dépendance de test, absente du site)', async () => {
    mermaid.initialize({ securityLevel: 'loose', startOnLoad: false });
    const g: Graphe = {
      sens: 'LR',
      noeuds: [
        { id: 'a', titre: 'Lint', genre: 'noeud' },
        { id: 'b', titre: 'Build', genre: 'noeud' },
        { id: 'c', titre: 'Gitleaks', genre: 'gate', detail: 'secrets' },
      ],
      liens: [
        { de: 'a', vers: 'b' },
        { de: 'b', vers: 'c' },
      ],
      groupes: [],
    };
    await expect(mermaid.parse(versMermaid(g))).resolves.toBeTruthy();
  });
});
