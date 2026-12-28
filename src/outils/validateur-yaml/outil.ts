import { lireYaml } from '../../lib/yaml.ts';
import type { Contexte, Entree, Outil, Resultat } from '../../lib/types.ts';

const TAILLE_MAX = 100_000; // 100 Ko : la lecture tient sous 5 s dans le navigateur

export const outil: Outil = {
  slug: 'validateur-yaml',
  titre: 'Validateur YAML',
  titreSeo: 'Validateur YAML (YAML vers JSON)',
  resume:
    'Vérifie la syntaxe de ton YAML directement dans le navigateur et copie le résultat en JSON, sans envoyer tes données au serveur.',
  famille: 'devops',
  publics: ['P1', 'P2'],
  lecture: true,
  exempleAccueil: 'YAML → JSON',
  champs: [
    {
      type: 'texte',
      nom: 'yaml',
      libelle: 'Texte YAML',
      exemple: 'pays: no\nville: Lille',
      multiligne: true,
      avertissement: "Rien n'est envoyé ni enregistré. Par prudence, colle un exemple plutôt qu'un vrai secret de production.",
    },
  ],
  // Le lien vers le validateur Kubernetes n'apparaît que lorsque ce dernier
  // existe dans le registre (PR suivante) : `outilParSlug` le filtre sinon.
  lies: ['comparateur-textes', 'validateur-kubernetes'],
  async executer(entree: Entree, _ctx: Contexte): Promise<Resultat> {
    const texte = entree['yaml'] ?? '';
    if (new TextEncoder().encode(texte).length > TAILLE_MAX) {
      return {
        ok: false,
        erreur: { titre: 'Fichier trop lourd', message: 'Ton YAML dépasse 100 Ko. Raccourcis le texte.' },
      };
    }
    const r = lireYaml(texte);
    if (!r.ok) {
      return { ok: false, erreur: r.erreur ?? { message: 'Ton YAML contient une erreur de syntaxe.' } };
    }
    return {
      ok: true,
      sorties: [{ type: 'code', titre: 'JSON', langage: 'json', texte: r.json, boite: true }],
      alertes: r.alertes,
    };
  },
};
