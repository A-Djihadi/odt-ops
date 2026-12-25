import { describe, expect, it } from 'vitest';
import { outil as cronExplique } from './outil.ts';
import { analyserCron } from '../../lib/cron.ts';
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
    expect(r.alertes.some((a) => a.message.includes("l’un ou l’autre"))).toBe(true);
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

// --- Phrase de lecture : la minute doit toujours apparaître. ---

const NBSP = '\u00A0';

// UTC : la phrase ne dépend ni de l'horloge ni du fuseau, et UTC évite le scan
// du changement d'heure (366 jours) qui ralentirait chaque analyse.
const phrase = (expression: string, fuseau = 'UTC'): string => {
  const r = analyserCron(expression, HORLOGE, fuseau);
  if (!r.ok) throw new Error(r.erreur);
  return r.analyse.phrase;
};

// Espace insécable entre l'heure et la minute (« 18 h 50 »).
const hm = (h: number, m: number) => `${h}${NBSP}h${NBSP}${String(m).padStart(2, '0')}`;

describe('phrase de lecture', () => {
  it('décrit chaque expression avec la phrase exacte attendue', () => {
    const table: [string, string][] = [
      ['15 8-18 * * *', `Chaque jour, chaque heure, de ${hm(8, 15)} à ${hm(18, 15)}.`],
      ['0 8-18 * * *', `Chaque jour, chaque heure, de 8${NBSP}h à 18${NBSP}h.`],
      ['5 */2 * * *', 'Chaque jour, toutes les 2 heures, à la minute 5.'],
      ['0,10,20,30,40,50 8-18 1,15 * 1-5', `Du lundi au vendredi et les 1er et 15 du mois aux minutes 0, 10, 20, 30, 40 et 50 de chaque heure, de 8${NBSP}h à ${hm(18, 50)}.`],
      ['*/10 8-18 * * *', `Chaque jour, toutes les 10 minutes, de 8${NBSP}h à ${hm(18, 50)}.`],
      ['0,30 9 * * *', `Chaque jour à ${hm(9, 0)} et ${hm(9, 30)}.`],
      ['0 9,17 * * *', `Chaque jour à 9${NBSP}h et 17${NBSP}h.`],
      ['7,22 */3 * * *', 'Chaque jour, toutes les 3 heures, aux minutes 7 et 22.'],
      ['59 23 * * *', `Chaque jour à ${hm(23, 59)}.`],
      ['0 0 1 1 *', 'Le 1er du mois à minuit en janvier.'],
      ['* 8 * * *', `Chaque jour, chaque minute à 8${NBSP}h.`],
      ['*/7 * * * *', 'Chaque jour aux minutes 0, 7, 14, 21, 28, 35, 42, 49 et 56 de chaque heure.'],
      ['15 9,17 * * *', `Chaque jour à ${hm(9, 15)} et ${hm(17, 15)}.`],
      ['0,10,20,30,40,50 8-18 * * *', `Chaque jour aux minutes 0, 10, 20, 30, 40 et 50 de chaque heure, de 8${NBSP}h à ${hm(18, 50)}.`],
      ['0 */5 * * *', `Chaque jour à 0${NBSP}h, 5${NBSP}h, 10${NBSP}h, 15${NBSP}h et 20${NBSP}h.`],
      ['0 */2 * * *', 'Chaque jour, toutes les 2 heures.'],
      ['15 3 * 1,6 1,3', `Le lundi et le mercredi à ${hm(3, 15)} en janvier et juin.`],
      ['10-20 8 * * *', `Chaque jour, de ${hm(8, 10)} à ${hm(8, 20)}.`],
      ['0 * * * *', 'Chaque jour, chaque heure.'],
      ['30 8 * * 1-5', `Du lundi au vendredi à ${hm(8, 30)}.`],
      ['15 * * * *', 'Chaque jour à la minute 15 de chaque heure.'],
      ['*/15 9-17 * * 1-5', `Du lundi au vendredi, toutes les 15 minutes, de 9${NBSP}h à ${hm(17, 45)}.`],
      ['0,30 * * * *', 'Chaque jour aux minutes 0 et 30 de chaque heure.'],
      ['5 0 * * *', `Chaque jour à ${hm(0, 5)}.`],
      ['0 12 * * *', 'Chaque jour à midi.'],
      ['* * * * *', 'Chaque minute.'],
      ['* 8-18 * * *', `Chaque jour, chaque minute de 8${NBSP}h à 18${NBSP}h.`],
      ['45 * * * *', 'Chaque jour à la minute 45 de chaque heure.'],
      ['0,10,20,30,40,50 * * * *', 'Chaque jour aux minutes 0, 10, 20, 30, 40 et 50 de chaque heure.'],
      ['*/30 8-18 * * *', `Chaque jour, toutes les 30 minutes, de 8${NBSP}h à ${hm(18, 30)}.`],
      ['30 9 * * *', `Chaque jour à ${hm(9, 30)}.`],
      ['0 0 * * *', 'Chaque jour à minuit.'],
      ['0,45 3 * * *', `Chaque jour à ${hm(3, 0)} et ${hm(3, 45)}.`],
    ];
    for (const [expression, attendue] of table) {
      expect(phrase(expression), expression).toBe(attendue);
    }
  });

  it('joint l\u2019heure et la minute par des espaces insécables', () => {
    const p = phrase('30 8 * * *');
    expect(p).toContain(`8${NBSP}h${NBSP}30`);
    expect(p).not.toContain('8 h 30');
  });

  it('deux expressions aux exécutions différentes ne donnent jamais la même phrase', () => {
    const minutes = ['*', '0', '5', '15', '30', '59', '*/10', '*/15', '0,30', '10-20', '0,10,20,30,40,50', '7,22'];
    const heures = ['*', '8', '9', '23', '0', '12', '18', '8-18', '9,17', '10-12', '*/2', '0-5'];
    const phrases = new Set<string>();
    for (const mn of minutes) {
      for (const h of heures) {
        // UTC : même phrase, mais sans le scan du changement d'heure (rapide).
        const p = phrase(`${mn} ${h} * * *`, 'UTC');
        expect(phrases.has(p), `${mn} ${h} → phrase déjà vue : « ${p} »`).toBe(false);
        phrases.add(p);
      }
    }
    expect(phrases.size).toBe(minutes.length * heures.length);
  });

  it('des jour, mois et jour de semaine différents ne donnent jamais la même phrase', () => {
    const jours = ['*', '1', '15', '1,15', '10-12'];
    const mois = ['*', '1', '6', '1,6', '3-5'];
    const semaines = ['*', '1', '1,3', '1-5', '0,6'];
    const phrases = new Set<string>();
    for (const j of jours) {
      for (const mo of mois) {
        for (const s of semaines) {
          const p = phrase(`15 3 ${j} ${mo} ${s}`, 'UTC');
          expect(phrases.has(p), `15 3 ${j} ${mo} ${s} → phrase déjà vue : « ${p} »`).toBe(false);
          phrases.add(p);
        }
      }
    }
    expect(phrases.size).toBe(jours.length * mois.length * semaines.length);
  });
});
