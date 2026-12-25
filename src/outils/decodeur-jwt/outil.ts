import { analyserJwt } from '../../lib/jwt.ts';
import type { Contexte, Entree, Outil, Resultat } from '../../lib/types.ts';

export const outil: Outil = {
  slug: 'decodeur-jwt',
  titre: 'Décodeur JWT',
  titreSeo: 'Décodeur JWT (JWT decode)',
  resume:
    'Lis l’en-tête et le contenu d’un JWT dans ton navigateur. Le décodeur ne vérifie pas la signature.',
  famille: 'devops',
  publics: ['P2'],
  exempleAccueil: 'Signature non vérifiée',
  champs: [
    {
      type: 'texte',
      nom: 'jeton',
      libelle: 'Jeton JWT',
      exemple: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.abc',
      avertissement: "Utilise un jeton de test, pas un jeton de production. Ton jeton n'est envoyé ni enregistré.",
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
