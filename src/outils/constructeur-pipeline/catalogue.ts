// Catalogue des 15 blocs du constructeur (docs/catalogue-blocs.md). Un bloc a un
// id, un titre, une famille, des options (mêmes Champ que Outil) et le genre qui
// décide où il se place : « step » se compose dans un job, « gate » forme un job
// de sécurité à lui tout seul.
import type { Champ } from '../../lib/types.ts';

export type GenreBloc = 'step' | 'gate';

export interface Bloc {
  id: string;
  titre: string;
  famille: string;
  genre: GenreBloc;
  champs: Champ[];
  // Technos qui savent générer ce bloc. Absent = toutes.
  technos?: string[];
  // Bloc proposé en remplacement quand la techno ne le prend pas en charge.
  remplace?: string;
  // Nom d'outil officiel (pour le schéma : « Gitleaks ») et domaine court
  // (« secrets ») affichés en « Gate · secrets ». Gates uniquement.
  outil?: string;
  domaine?: string;
}

export const CATALOGUE: Bloc[] = [
  { id: 'preparer', titre: 'Préparer', famille: 'Projet', genre: 'step', champs: [] },
  {
    id: 'cache',
    titre: 'Cache',
    famille: 'Projet',
    genre: 'step',
    champs: [{ type: 'texte', nom: 'verrou', libelle: 'Fichier de verrouillage', exemple: 'package-lock.json' }],
  },
  {
    id: 'lint',
    titre: 'Lint',
    famille: 'Vérification',
    genre: 'step',
    champs: [{ type: 'texte', nom: 'commande', libelle: 'Commande', exemple: 'npm run lint' }],
  },
  {
    id: 'tests',
    titre: 'Tests',
    famille: 'Vérification',
    genre: 'step',
    champs: [{ type: 'texte', nom: 'commande', libelle: 'Commande', exemple: 'npm test' }],
  },
  {
    id: 'matrice',
    titre: 'Matrice de versions',
    famille: 'Vérification',
    genre: 'step',
    champs: [{ type: 'texte', nom: 'versions', libelle: 'Versions (2 à 5, séparées par des virgules)', exemple: '24,26' }],
  },
  {
    id: 'build',
    titre: 'Build',
    famille: 'Livraison',
    genre: 'step',
    champs: [{ type: 'texte', nom: 'commande', libelle: 'Commande', exemple: 'npm run build' }],
  },
  {
    id: 'artefact',
    titre: 'Artefact',
    famille: 'Livraison',
    genre: 'step',
    champs: [
      { type: 'texte', nom: 'nom', libelle: 'Nom', exemple: 'dist' },
      { type: 'texte', nom: 'dossier', libelle: 'Dossier', exemple: 'dist/' },
    ],
  },
  {
    id: 'image',
    titre: 'Image Docker',
    famille: 'Livraison',
    genre: 'step',
    champs: [
      { type: 'texte', nom: 'registre', libelle: 'Registre', exemple: 'ghcr.io/my-org/my-app' },
      { type: 'texte', nom: 'nom', libelle: 'Nom de l’image', exemple: 'my-app' },
    ],
  },
  { id: 'gitleaks', titre: 'Détection de secrets', famille: 'Sécurité', genre: 'gate', outil: 'Gitleaks', domaine: 'secrets', champs: [] },
  {
    id: 'trivy',
    titre: 'Vulnérabilités et configurations',
    famille: 'Sécurité',
    genre: 'gate',
    outil: 'Trivy',
    domaine: 'dépendances',
    champs: [{ type: 'choix', nom: 'gravite', libelle: 'Gravité minimale', options: ['HIGH,CRITICAL', 'CRITICAL'], exemple: 'HIGH,CRITICAL' }],
  },
  {
    id: 'semgrep',
    titre: 'Analyse statique du code',
    famille: 'Sécurité',
    genre: 'gate',
    outil: 'Semgrep',
    domaine: 'code',
    champs: [{ type: 'texte', nom: 'regles', libelle: 'Jeu de règles', exemple: 'p/default' }],
  },
  {
    id: 'hadolint',
    titre: 'Analyse du Dockerfile',
    famille: 'Sécurité',
    genre: 'gate',
    outil: 'Hadolint',
    domaine: 'Dockerfile',
    champs: [{ type: 'texte', nom: 'chemin', libelle: 'Chemin du Dockerfile', exemple: 'Dockerfile' }],
  },
  {
    id: 'codeql',
    titre: 'Analyse de code (CodeQL)',
    famille: 'Sécurité',
    genre: 'gate',
    technos: ['github'],
    remplace: 'semgrep',
    outil: 'CodeQL',
    domaine: 'code',
    champs: [{ type: 'texte', nom: 'langage', libelle: 'Langage', exemple: 'javascript-typescript' }],
  },
  {
    id: 'approbation',
    titre: 'Approbation manuelle',
    famille: 'Livraison',
    genre: 'step',
    champs: [{ type: 'texte', nom: 'message', libelle: 'Message', exemple: 'Vérifier avant de déployer' }],
  },
  {
    id: 'deployer',
    titre: 'Déployer sur Kubernetes',
    famille: 'Livraison',
    genre: 'step',
    champs: [
      { type: 'texte', nom: 'deploiement', libelle: 'Déploiement', exemple: 'deployment/my-app' },
      { type: 'texte', nom: 'conteneur', libelle: 'Conteneur', exemple: 'my-app' },
    ],
  },
];

export function blocParId(id: string): Bloc | undefined {
  return CATALOGUE.find((b) => b.id === id);
}

export function familleBlocs(blocs: Bloc[]): string[] {
  return [...new Set(blocs.map((b) => b.famille))];
}
