import { describe, expect, it } from 'vitest';
import { outil as cronExplique } from './outil.ts';
import type { Contexte } from '../../lib/types.ts';

const HORLOGE = new Date('2026-12-22T18:00:00+01:00');
const ctx = (maintenant = HORLOGE): Contexte => ({ maintenant, donnees: {} });

describe('cron-explique', () => {
  it('explique */15 9-17 * * 1-5 en français et liste les 5 prochaines exécutions', async () => {
    const r = await cronExplique.executer({ expression: '*/15 9-17 * * 1-5', fuseau: 'Europe/Paris' }, ctx());
    if (!r.ok) throw new Error(r.erreur.message);
    const phrase = r.sorties.find((s) => s.type === 'phrase');
    expect(phrase && phrase.type === 'phrase' ? phrase.texte : '').toMatch(/[a-zàâäéèêëîïôöùûüç]/i);
    const prochaines = r.sorties.find((s) => s.type === 'tableau' && s.titre === 'Prochaines exécutions');
    expect(prochaines && prochaines.type === 'tableau' ? prochaines.lignes.length : 0).toBe(5);
    if (prochaines?.type === 'tableau') {
      const lignes = prochaines.lignes.map((l) => l[1]);
      expect(lignes).toEqual(['09:00', '09:15', '09:30', '09:45', '10:00']);
      expect(prochaines.lignes[0][0]).toContain('23 décembre');
    }
  });

  it('signale « l\'un ou l\'autre » pour 0 3 1 * 1 et liste 28/12, 01/01 et 04/01', async () => {
    const r = await cronExplique.executer({ expression: '0 3 1 * 1', fuseau: 'Europe/Paris' }, ctx());
    if (!r.ok) throw new Error(r.erreur.message);
    expect(r.alertes.some((a) => a.message.includes("l'un ou l'autre"))).toBe(true);
    const prochaines = r.sorties.find((s) => s.type === 'tableau' && s.titre === 'Prochaines exécutions');
    if (prochaines?.type === 'tableau') {
      expect(prochaines.lignes.slice(0, 3).map((l) => l[1])).toEqual(['03:00', '03:00', '03:00']);
      expect(prochaines.lignes[0][0]).toContain('28 décembre');
      expect(prochaines.lignes[1][0]).toContain('1 janvier');
      expect(prochaines.lignes[2][0]).toContain('4 janvier');
    }
  });

  it('signale l\'heure sautée du 28/03/2027 pour 30 2 * * *', async () => {
    const horloge = new Date('2027-03-27T12:00:00+01:00');
    const r = await cronExplique.executer({ expression: '30 2 * * *', fuseau: 'Europe/Paris' }, ctx(horloge));
    if (!r.ok) throw new Error(r.erreur.message);
    const alerte = r.alertes.find((a) => a.message.includes('sautée'));
    expect(alerte).toBeDefined();
    expect(alerte?.message).toContain('28 mars 2027');
  });

  it('refuse le format Quartz avec un message clair', async () => {
    const r = await cronExplique.executer({ expression: '0 0 12 * * ?', fuseau: 'Europe/Paris' }, ctx());
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erreur.message).toContain('Quartz');
  });

  it('refuse une minute hors bornes et une saisie vide en nommant le champ', async () => {
    const minute = await cronExplique.executer({ expression: '61 * * * *', fuseau: 'Europe/Paris' }, ctx());
    expect(minute.ok).toBe(false);
    if (!minute.ok) expect(minute.erreur.message.toLowerCase()).toContain('minute');

    const vide = await cronExplique.executer({ expression: '', fuseau: 'Europe/Paris' }, ctx());
    expect(vide.ok).toBe(false);
    if (!vide.ok) expect(vide.erreur.message).toContain('Expression');
  });

  it('ne déclenche aucune alerte d\'heure sautée en UTC', async () => {
    const horloge = new Date('2027-03-27T12:00:00+00:00');
    const r = await cronExplique.executer({ expression: '30 2 * * *', fuseau: 'UTC' }, ctx(horloge));
    if (!r.ok) throw new Error(r.erreur.message);
    expect(r.alertes.some((a) => a.message.includes('sautée'))).toBe(false);
  });
});
