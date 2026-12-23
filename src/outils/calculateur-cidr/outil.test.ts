import { describe, expect, it } from 'vitest';
import { outil } from './outil.ts';
import type { Contexte, Sortie } from '../../lib/types.ts';

const ctx: Contexte = { maintenant: new Date('2026-12-22T18:00:00+01:00'), donnees: {} };

function tableau(sorties: Sortie[], titre: string): string[][] {
  const s = sorties.find((x) => x.type === 'tableau' && x.titre === titre);
  if (!s || s.type !== 'tableau') throw new Error(`tableau introuvable : ${titre}`);
  return s.lignes;
}

describe('calculateur-cidr', () => {
  it('décompose 192.168.1.10/26', async () => {
    const r = await outil.executer({ cidr: '192.168.1.10/26', decouper: '' }, ctx);
    if (!r.ok) throw new Error(r.erreur.message);
    const lignes = tableau(r.sorties, 'Adresse réseau');
    const cellule = (nom: string) => lignes.find((l) => l[0] === nom)?.[1];
    expect(cellule('Réseau')).toBe('192.168.1.0');
    expect(cellule('Diffusion')).toBe('192.168.1.63');
    expect(cellule('Plage')).toBe('192.168.1.1 – 192.168.1.62');
    expect(cellule('Adresses utilisables')).toBe('62');
  });

  it('traite /31 (RFC 3021) et /32', async () => {
    const r31 = await outil.executer({ cidr: '10.0.0.0/31', decouper: '' }, ctx);
    if (!r31.ok) throw new Error(r31.erreur.message);
    expect(tableau(r31.sorties, 'Adresse réseau').find((l) => l[0] === 'Adresses utilisables')?.[1]).toBe('2');
    expect(r31.alertes.some((a) => a.message.includes('RFC 3021'))).toBe(true);

    const r32 = await outil.executer({ cidr: '10.0.0.1/32', decouper: '' }, ctx);
    if (!r32.ok) throw new Error(r32.erreur.message);
    expect(tableau(r32.sorties, 'Adresse réseau').find((l) => l[0] === 'Adresses utilisables')?.[1]).toBe('1');
  });

  it('découpe 10.0.0.0/24 en /26 : quatre réseaux dans l\u2019ordre', async () => {
    const r = await outil.executer({ cidr: '10.0.0.0/24', decouper: '26' }, ctx);
    if (!r.ok) throw new Error(r.erreur.message);
    const sous = tableau(r.sorties, 'Découpage en 4 sous-réseaux');
    expect(sous.map((l) => l[0])).toEqual(['10.0.0.0/26', '10.0.0.64/26', '10.0.0.128/26', '10.0.0.192/26']);
  });

  it('ne déborde pas sur 0.0.0.0/0 et distingue les erreurs', async () => {
    const r0 = await outil.executer({ cidr: '0.0.0.0/0', decouper: '' }, ctx);
    if (!r0.ok) throw new Error(r0.erreur.message);
    expect(tableau(r0.sorties, 'Adresse réseau').find((l) => l[0] === 'Diffusion')?.[1]).toBe('255.255.255.255');

    const ip = await outil.executer({ cidr: '300.1.1.1/24', decouper: '' }, ctx);
    expect(ip.ok).toBe(false);
    if (!ip.ok) expect(ip.erreur.message).toContain('octet');

    const prefixe = await outil.executer({ cidr: '10.0.0.0/33', decouper: '' }, ctx);
    expect(prefixe.ok).toBe(false);
    if (!prefixe.ok) expect(prefixe.erreur.message.toLowerCase()).toContain('préfixe');

    const ipv6 = await outil.executer({ cidr: '2001:db8::/32', decouper: '' }, ctx);
    expect(ipv6.ok).toBe(false);
    if (!ipv6.ok) expect(ipv6.erreur.message).toContain('IPv6');

    // trois messages distincts
    const messages = [ip, prefixe, ipv6].map((x) => (!x.ok ? x.erreur.message : ''));
    expect(new Set(messages).size).toBe(3);
  });
});
