// Graphe d'infrastructure : la brique graphe (ADR-0007) enrichie du nom et du
// type de chaque ressource. Un seul graphe sert à tout : le rendu HTML par
// application, la lecture texte et les exports SVG, PNG et Mermaid.
import type { Alerte, Graphe, Lien, Noeud } from '../../lib/types.ts';

export type Genre =
  | 'ingress'
  | 'service'
  | 'pods'
  | 'configmap'
  | 'secret'
  | 'pvc'
  | 'conteneur'
  | 'volume'
  | 'dossier'
  | 'reseau'
  | 'absent';

export interface NoeudInfra extends Noeud {
  genre: Genre;
  /** Nom de la ressource, tel qu'écrit dans le fichier. */
  nom: string;
  /** Type lisible : Ingress, Service, ConfigMap, Secret, PVC, Volume… */
  type: string;
  /** Pods : type et nom du contrôleur (« Deployment / web »). */
  controleur?: string;
}

export interface LienInfra extends Lien {
  /** Dépendance : env, envFrom, volumes, projected, imagePullSecrets, depends_on, networks. */
  moyen?: string;
  /** Ingress : hôte et chemin de la règle. */
  route?: string;
  /** Port affiché sur le lien (« http : 80 »). */
  port?: string;
  /** Dépendance facultative (optional: true) : absente sans être cassée. */
  facultatif?: boolean;
}

export interface GrapheInfra extends Graphe {
  noeuds: NoeudInfra[];
  liens: LienInfra[];
}

export interface Analyse {
  format: 'Kubernetes' | 'Compose';
  graphe: GrapheInfra;
  /** Ressources lues dans le fichier, sans les nœuds « absents ». */
  lues: number;
  /** Ressources lues mais non dessinées, par groupe : « 11 ServiceAccounts ». */
  nonDessinees: { groupe: string; types: { type: string; nombre: number }[] }[];
  avis: Alerte[];
  /** Ligne sous le titre de la boîte : namespace ou réseaux. */
  detail: string;
}

export type Obj = Record<string, unknown>;

export const estObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
export const liste = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const chaine = (v: unknown): string | undefined =>
  typeof v === 'string' ? v : typeof v === 'number' || typeof v === 'bigint' ? String(v) : undefined;

// « Pods de web », « Pods d’api ».
export function de(nom: string): string {
  return /^[aeiouyéèêàâîôûh]/i.test(nom) ? `d’${nom}` : `de ${nom}`;
}
