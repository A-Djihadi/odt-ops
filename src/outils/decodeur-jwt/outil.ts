import { analyserJwt } from '../../lib/jwt.ts';
import type { Contexte, Entree, Outil, Resultat } from '../../lib/types.ts';

export const outil: Outil = {
  slug: 'decodeur-jwt',
  titre: 'Décodeur JWT (JWT decode)',
  resume:
    'Lis l\u2019en-tête et le contenu d\u2019un jeton JWT dans ton navigateur, sans jamais en vérifier la signature ni l\u2019envoyer.',
  famille: 'devops',
  publics: ['P2'],
  champs: [
    {
      type: 'texte',
      nom: 'jeton',
      libelle: 'Jeton JWT',
      exemple: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.abc',
      avertissement: "Rien n'est envoyé ni enregistré. Par prudence, colle un exemple plutôt qu'un vrai secret de production.",
    },
  ],
  lies: ['calculateur-cidr'],
  async executer(entree: Entree, ctx: Contexte): Promise<Resultat> {
    const r = analyserJwt(entree['jeton'] ?? '', ctx.maintenant);
    if (!r.ok) return { ok: false, erreur: { message: r.erreur } };
    return {
      ok: true,
      sorties: [
        { type: 'code', titre: 'En-tête', langage: 'json', texte: r.entete },
        { type: 'code', titre: 'Contenu', langage: 'json', texte: r.contenu },
      ],
      alertes: r.alertes,
    };
  },
};
