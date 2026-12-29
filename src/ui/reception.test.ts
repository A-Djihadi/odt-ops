import { describe, expect, it } from 'vitest';
import { CLE_OUVRIR, envoyer, recevoir } from './reception.ts';

function stockage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: () => null,
    get length() {
      return m.size;
    },
  };
}

describe('« Ouvrir dans… » : réception', () => {
  it('le manifest envoyé par le générateur est lu une fois, puis sessionStorage est vide', () => {
    const s = stockage();
    envoyer(s, { cible: 'validateur-kubernetes', champ: 'manifest', texte: 'apiVersion: v1', source: 'generateur-manifest' });
    expect(recevoir(s, 'validateur-kubernetes')).toEqual({ champ: 'manifest', texte: 'apiVersion: v1', provenance: 'Manifest reçu du générateur' });
    expect(s.length).toBe(0);
    expect(recevoir(s, 'validateur-kubernetes')).toBeNull();
  });

  it('un envoi pour un autre outil reste en place ; un envoi illisible est effacé', () => {
    const s = stockage();
    envoyer(s, { cible: 'visualiseur-infra', champ: 'manifest', texte: 'x', source: 'generateur-manifest' });
    expect(recevoir(s, 'validateur-kubernetes')).toBeNull();
    expect(s.getItem(CLE_OUVRIR)).not.toBeNull();
    s.setItem(CLE_OUVRIR, '{pas du json');
    expect(recevoir(s, 'validateur-kubernetes')).toBeNull();
    expect(s.length).toBe(0);
  });
});
