import { describe, expect, it } from 'vitest';
import { lireYaml } from './yaml.ts';

// Lecture YAML commune aux cinq outils du lot 2 (ticket 14, première moitié).
// Contrat : multi-documents, limite d'alias (100), positions sur le fichier
// entier, clés dupliquées, et erreur d'indentation pointant le premier
// caractère non blanc.

describe('lireYaml', () => {
  it('convertit un document simple en JSON, valeurs typées', () => {
    const r = lireYaml('pays: no\nville: Lille\n');
    expect(r.ok).toBe(true);
    expect(JSON.parse(r.json)).toEqual({ pays: 'no', ville: 'Lille' });
    expect(r.nbDocuments).toBe(1);
    expect(r.alertes).toHaveLength(1); // « no » → alerte YAML 1.1
  });

  it('accepte plusieurs documents et produit un tableau JSON', () => {
    const r = lireYaml('a: 1\n---\nb: 2\n');
    expect(r.ok).toBe(true);
    expect(r.nbDocuments).toBe(2);
    expect(JSON.parse(r.json)).toEqual([{ a: 1 }, { b: 2 }]);
  });

  it('signale une clé dupliquée en alerte, sans casser la conversion', () => {
    const r = lireYaml('pays: no\nville: Lille\npays: fr\n');
    expect(r.ok).toBe(true);
    const doublon = r.alertes.find((a) => a.message.includes('pays'));
    expect(doublon).toBeTruthy();
    expect(doublon!.niveau).toBe('attention');
    expect(JSON.parse(r.json)).toEqual({ pays: 'fr', ville: 'Lille' });
  });

  it('alerte YAML 1.1 : no est du texte en 1.2, un booléen en 1.1', () => {
    const r = lireYaml('pays: no\n');
    expect(r.ok).toBe(true);
    const alerte = r.alertes.find((a) => a.titre?.includes('YAML 1.1'));
    expect(alerte).toBeTruthy();
    expect(alerte!.message).toContain('ligne 1');
    // yes, on, off sont aussi des booléens YAML 1.1 ; true reste un booléen en 1.2.
    const oui = lireYaml('actif: yes\n').alertes;
    expect(oui.some((a) => a.titre?.includes('YAML 1.1'))).toBe(true);
    const vrais = lireYaml('actif: true\n').alertes;
    expect(vrais.some((a) => a.titre?.includes('YAML 1.1'))).toBe(false);
  });

  it('erreur d’indentation : ligne 3, colonne 2 (premier caractère non blanc)', () => {
    const r = lireYaml('app:\n  name: web\n port: 80\n');
    expect(r.ok).toBe(false);
    expect(r.erreur).toBeTruthy();
    expect(r.erreur!.ligne).toBe(3);
    expect(r.erreur!.colonne).toBe(2);
  });

  it('refuse vite une bombe d’alias', () => {
    const lignes = ['a: &a [1,1,1,1,1,1,1,1,1]'];
    let prev = 'a';
    for (let i = 0; i < 9; i++) {
      const lettre = String.fromCharCode(98 + i);
      lignes.push(`${lettre}: &${lettre} [${Array(9).fill('*' + prev).join(',')}]`);
      prev = lettre;
    }
    const debut = Date.now();
    const r = lireYaml(lignes.join('\n'));
    expect(Date.now() - debut).toBeLessThan(500);
    expect(r.ok).toBe(false);
    expect(r.erreur!.titre).toContain('alias');
  });

  it('refuse plus de 200 documents', () => {
    const docs = Array.from({ length: 201 }, (_, i) => `k${i}: v${i}`).join('\n---\n');
    const r = lireYaml(docs);
    expect(r.ok).toBe(false);
    expect(r.erreur!.message).toContain('200');
  });
});
