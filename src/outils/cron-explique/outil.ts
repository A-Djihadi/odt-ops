import { analyserCron, formaterExecution } from '../../lib/cron.ts';
import type { Contexte, Entree, Outil, Resultat } from '../../lib/types.ts';

const FUSEAUX = ['Europe/Paris', 'UTC'];

export const outil: Outil = {
  slug: 'cron-explique',
  titre: 'Cron expliqué',
  resume:
    'À quelle heure tourne ton cron Unix ? Lis son horaire en français et les cinq prochaines dates dans le fuseau de ton choix.',
  famille: 'devops',
  publics: ['P1', 'P2'],
  exempleAccueil: '30 8 * * 1-5',
  champs: [
    { type: 'texte', nom: 'expression', libelle: 'Expression Unix', exemple: '30 8 * * 1-5' },
    { type: 'choix', nom: 'fuseau', libelle: 'Fuseau horaire', options: FUSEAUX, exemple: 'Europe/Paris' },
  ],
  lies: [],
  async executer(entree: Entree, ctx: Contexte): Promise<Resultat> {
    const expression = entree['expression'] ?? '';
    const fuseau = FUSEAUX.includes(entree['fuseau'] ?? '') ? entree['fuseau'] : 'Europe/Paris';
    const r = analyserCron(expression, ctx.maintenant, fuseau);
    if (!r.ok) return { ok: false, erreur: { message: r.erreur } };
    const { analyse } = r;
    return {
      ok: true,
      sorties: [
        { type: 'phrase', titre: 'Lecture', texte: analyse.phrase },
        {
          type: 'tableau',
          titre: 'Les cinq champs',
          colonnes: ['Valeur', 'Champ', 'Explication'],
          lignes: analyse.champs.map((c) => [c.valeur, c.nom, c.explication]),
        },
        {
          type: 'tableau',
          titre: 'Prochaines exécutions',
          colonnes: ['Date', 'Heure'],
          lignes: analyse.executions.map((e) => {
            const f = formaterExecution(e.instant, fuseau);
            return [f.date, f.heure];
          }),
        },
      ],
      alertes: analyse.alertes,
    };
  },
};
