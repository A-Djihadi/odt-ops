import { describe, expect, it } from 'vitest';
import { outil } from './outil.ts';
import type { Contexte } from '../../lib/types.ts';

const ctx: Contexte = { maintenant: new Date('2026-12-22T18:00:00+01:00'), donnees: {} };

function b64url(s: string): string {
  return Buffer.from(s, 'utf8').toString('base64url');
}
function fabriquer(entete: object, contenu: object, signature = 'sig'): string {
  return `${b64url(JSON.stringify(entete))}.${b64url(JSON.stringify(contenu))}.${signature}`;
}

describe('decodeur-jwt', () => {
  it('décode en-tête et contenu, accents compris', async () => {
    const jeton = fabriquer({ alg: 'HS256', typ: 'JWT' }, { sub: '123', nom: 'Élodie À' });
    const r = await outil.executer({ jeton }, ctx);
    if (!r.ok) throw new Error(r.erreur.message);
    const code = r.sorties.filter((s) => s.type === 'code');
    expect(code.length).toBe(2);
    const contenu = code.find((c) => c.type === 'code' && c.titre === 'Contenu');
    expect(contenu && contenu.type === 'code' ? contenu.texte : '').toContain('Élodie');
    expect(contenu && contenu.type === 'code' ? contenu.texte : '').toContain('À');
  });

  it('alerte sur exp passé, exp absent et alg none', async () => {
    const passe = fabriquer({ alg: 'HS256' }, { exp: Math.floor(Date.parse('2020-01-01T00:00:00Z') / 1000) });
    const r1 = await outil.executer({ jeton: passe }, ctx);
    if (!r1.ok) throw new Error(r1.erreur.message);
    expect(r1.alertes.some((a) => a.niveau === 'danger' && a.message.includes('expiré'))).toBe(true);

    const absent = fabriquer({ alg: 'HS256' }, { sub: 'x' });
    const r2 = await outil.executer({ jeton: absent }, ctx);
    if (!r2.ok) throw new Error(r2.erreur.message);
    expect(r2.alertes.some((a) => a.message.includes('exp'))).toBe(true);

    const none = fabriquer({ alg: 'none' }, { sub: 'x' });
    const r3 = await outil.executer({ jeton: none }, ctx);
    if (!r3.ok) throw new Error(r3.erreur.message);
    expect(r3.alertes.some((a) => a.niveau === 'danger' && a.message.includes('none'))).toBe(true);
  });

  it('mentionne toujours la signature non vérifiée et jamais « valide »', async () => {
    const jeton = fabriquer({ alg: 'HS256' }, { sub: 'x' });
    const r = await outil.executer({ jeton }, ctx);
    if (!r.ok) throw new Error(r.erreur.message);
    expect(r.alertes.some((a) => a.message.includes('non vérifiée'))).toBe(true);
    const texte = JSON.stringify(r);
    expect(texte.toLowerCase()).not.toContain('valide');
  });

  it('distingue deux parties, base64 cassé et JSON cassé ; refuse un JWE', async () => {
    const deuxParties = await outil.executer({ jeton: 'a.b' }, ctx);
    expect(deuxParties.ok).toBe(false);
    if (!deuxParties.ok) expect(deuxParties.erreur.message).toContain('parties');

    const base64 = await outil.executer({ jeton: `@@@.${b64url('{}')}.sig` }, ctx);
    expect(base64.ok).toBe(false);
    if (!base64.ok) expect(base64.erreur.message.toLowerCase()).toContain('base64');

    const json = await outil.executer({ jeton: `${b64url('{pas du json')}.${b64url('{}')}.sig` }, ctx);
    expect(json.ok).toBe(false);
    if (!json.ok) expect(json.erreur.message).toContain('JSON');

    const jwe = await outil.executer({ jeton: 'a.b.c.d.e' }, ctx);
    expect(jwe.ok).toBe(false);
    if (!jwe.ok) expect(jwe.erreur.message).toContain('JWE');

    const messages = [deuxParties, base64, json, jwe].map((x) => (!x.ok ? x.erreur.message : ''));
    expect(new Set(messages).size).toBe(4);
  });
});
