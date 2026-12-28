import type { Contexte, Entree, Outil, Resultat, Sortie } from '../../lib/types.ts';
import { lireYaml } from '../../lib/yaml.ts';
import { disposer, versMermaid, versSvg } from '../../lib/graphe/index.ts';
import { analyserKubernetes } from './kubernetes.ts';
import { analyserCompose } from './compose.ts';
import { deplier, retirerSecrets } from './secrets.ts';
import { lecture, sections } from './sections.ts';
import { estObj } from './modele.ts';
import type { Analyse } from './modele.ts';
import exemple from './exemple.yaml?raw';

export const TAILLE_MAX = 1_000_000; // 1 Mo
export const MAX_RESSOURCES = 300;

// `{{ .Values }}`, `{{- include … }}` : un modèle Helm, pas encore du YAML.
const HELM = /\{\{-?\s*(?:\.Values|\.Release|\.Chart|include\b|template\b|if\b|range\b|toYaml\b)/;

const octets = (t: string) => new TextEncoder().encode(t).length;
const enMo = (n: number) => `${(n / 1_000_000).toFixed(1).replace('.', ',')} Mo`;

const refus = (titre: string, message: string, extra: { ligne?: number; colonne?: number } = {}): Resultat => ({
  ok: false,
  erreur: { champ: 'manifest', titre, message, ...extra },
});

// Format détecté sur le texte lu : Kubernetes si un document porte `kind`,
// Compose si l'unique document a une clé `services`.
export function analyser(texte: string): Resultat | Analyse {
  const n = octets(texte);
  if (n > TAILLE_MAX) return refus('Texte trop lourd', `${enMo(n)} reçus. Limite : 1 Mo. Raccourcis le texte.`);
  if (HELM.test(texte)) return refus('Modèle Helm', 'Modèle Helm, à rendre d’abord avec helm template.');

  // Documents vides compris : la limite de 300 porte ensuite sur les ressources.
  const l = lireYaml(texte, { maxDocuments: MAX_RESSOURCES * 4 });
  if (!l.ok) {
    const e = l.erreur!;
    if (e.titre === 'Trop de documents') {
      return refus('Trop de ressources', `${l.nbDocuments} documents. Sépare ton fichier en groupes de 300 ressources au maximum.`);
    }
    return refus(e.titre ?? 'YAML illisible', e.message, e.ligne ? { ligne: e.ligne, colonne: e.colonne } : {});
  }
  const docs = (l.nbDocuments > 1 ? (l.valeur as unknown[]) : [l.valeur]).filter((d) => d !== null && d !== undefined);
  if (docs.some((d) => estObj(d) && d.kind === 'Kustomization')) {
    return refus('Kustomize', 'Génère le YAML avant de le coller, avec kubectl kustomize.');
  }

  if (docs.some((d) => estObj(d) && typeof d.kind === 'string')) {
    const ressources = deplier(docs);
    if (ressources.length > MAX_RESSOURCES) {
      return refus('Trop de ressources', `${ressources.length} ressources. Sépare ton fichier en groupes de 300 au maximum.`);
    }
    return analyserKubernetes(ressources.map(retirerSecrets));
  }
  if (docs.length === 1 && estObj(docs[0]) && estObj(docs[0].services)) {
    const a = analyserCompose(docs[0]);
    if (a.lues > MAX_RESSOURCES) {
      return refus('Trop de ressources', `${a.lues} services, volumes et réseaux. Sépare ton fichier en groupes de 300 au maximum.`);
    }
    return a;
  }
  return refus(
    'Ni Kubernetes ni Compose',
    'Chaque ressource Kubernetes a un kind et une apiVersion. Un fichier Compose a une clé services.',
  );
}

export function sortieInfra(a: Analyse): Sortie {
  // Les exports viennent du même graphe que la page.
  let exports: { svg: string; mermaid: string } | undefined;
  let sansExport: string | undefined;
  try {
    exports = { svg: versSvg(disposer(a.graphe)), mermaid: versMermaid(a.graphe) };
  } catch {
    sansExport = 'Le schéma est trop grand pour être exporté. La lecture texte reste complète.';
  }
  return {
    type: 'infra',
    titre: `${a.lues} ${a.lues > 1 ? 'ressources' : 'ressource'}`,
    detail: `${a.format}. ${a.detail}`,
    avis: a.avis,
    groupes: sections(a),
    lecture: lecture(a.graphe),
    ...(exports ? { exports } : {}),
    ...(sansExport ? { sansExport } : {}),
  };
}

export const outil: Outil = {
  slug: 'visualiseur-infra',
  titre: 'Visualiser ton infrastructure',
  titreSeo: 'Visualiser un manifest Kubernetes ou un fichier Compose',
  resume:
    'Colle un manifest Kubernetes ou un fichier Compose : suis les ports et les dépendances, et repère les liens cassés. Tout reste dans ton navigateur.',
  chapeau: 'Suis les ports et les dépendances. Retire les valeurs des Secrets avant de coller ton fichier.',
  famille: 'devops',
  publics: ['P1', 'P2'],
  lecture: true,
  disposition: 'sources',
  guide: { chemin: 'k3d/ingress', titre: 'Trouver pourquoi ton Ingress ne répond pas' },
  exempleAccueil: 'Ingress → Service → pods',
  champs: [
    {
      type: 'texte',
      nom: 'manifest',
      libelle: 'Manifest Kubernetes ou fichier Compose',
      exemple: exemple.trimEnd(),
      multiligne: true,
      depot: { tailleMax: TAILLE_MAX },
    },
  ],
  lies: ['validateur-yaml', 'comparateur-textes'],
  async executer(entree: Entree, _ctx: Contexte): Promise<Resultat> {
    const texte = entree['manifest'] ?? '';
    if (texte.trim() === '') {
      return {
        ok: true,
        sorties: [],
        alertes: [{ niveau: 'info', titre: 'Rien à dessiner', message: 'Ajoute un manifest ou un fichier Compose pour voir ses dépendances.' }],
      };
    }
    const a = analyser(texte);
    if ('ok' in a) return a;
    return { ok: true, alertes: [], sorties: [sortieInfra(a)] };
  },
};
