import { describe, expect, it } from 'vitest';
import { outil } from './outil.ts';
import type { Contexte } from '../../lib/types.ts';

const ctx: Contexte = { maintenant: new Date('2026-12-22T18:00:00+01:00'), donnees: {} };

describe('validateur-yaml', () => {
  it('convertit le YAML en JSON, présenté dans une boîte', async () => {
    const r = await outil.executer({ yaml: 'pays: no\nville: Lille\n' }, ctx);
    if (!r.ok) throw new Error(r.erreur.message);
    const code = r.sorties.find((s) => s.type === 'code');
    expect(code).toBeTruthy();
    expect(code && code.type === 'code' ? code.titre : '').toBe('JSON');
    expect(code && code.type === 'code' ? code.boite : false).toBe(true);
    expect(JSON.parse(code && code.type === 'code' ? code.texte : '')).toEqual({ pays: 'no', ville: 'Lille' });
  });

  it('erreur d’indentation : ligne et colonne exactes', async () => {
    const r = await outil.executer({ yaml: 'app:\n  name: web\n port: 80\n' }, ctx);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.erreur.ligne).toBe(3);
      expect(r.erreur.colonne).toBe(2);
    }
  });

  it('clé dupliquée et pays: no en alertes, sans casser la conversion', async () => {
    const r = await outil.executer({ yaml: 'pays: no\nville: Lille\npays: fr\n' }, ctx);
    if (!r.ok) throw new Error(r.erreur.message);
    const doublon = r.alertes.find((a) => a.titre === 'Clé dupliquée');
    const yaml11 = r.alertes.find((a) => a.titre === 'Attention : YAML 1.1');
    expect(doublon).toBeTruthy();
    expect(yaml11).toBeTruthy();
    expect(doublon!.niveau).toBe('attention');
  });

  it('refuse une bombe d’alias', async () => {
    const lignes = ['a: &a [1,1,1,1,1,1,1,1,1]'];
    let prev = 'a';
    for (let i = 0; i < 9; i++) {
      const lettre = String.fromCharCode(98 + i);
      lignes.push(`${lettre}: &${lettre} [${Array(9).fill('*' + prev).join(',')}]`);
      prev = lettre;
    }
    const r = await outil.executer({ yaml: lignes.join('\n') }, ctx);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erreur.titre).toContain('alias');
  });

  it('accepte plusieurs documents YAML', async () => {
    const r = await outil.executer({ yaml: 'a: 1\n---\nb: 2\n' }, ctx);
    if (!r.ok) throw new Error(r.erreur.message);
    const code = r.sorties.find((s) => s.type === 'code');
    expect(JSON.parse(code && code.type === 'code' ? code.texte : '')).toEqual([{ a: 1 }, { b: 2 }]);
  });

  it('refuse plus de 100 Ko', async () => {
    const gros = 'x'.repeat(101_000);
    const r = await outil.executer({ yaml: gros }, ctx);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erreur.message).toContain('100 Ko');
  });

  it('accepte 95 Ko', async () => {
    let texte = '';
    for (let i = 0; texte.length < 95_000; i++) texte += `cle${i}: valeur\n`;
    const r = await outil.executer({ yaml: texte }, ctx);
    if (!r.ok) throw new Error(r.erreur.message);
    expect(r.ok).toBe(true);
  });
});
