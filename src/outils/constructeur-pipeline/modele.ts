// Modèle de pipeline du constructeur (ADR-0009). Les étapes s'enchaînent, les
// jobs d'une même étape tournent en parallèle, les blocs d'un job s'enchaînent.
// Les dépendances ne se saisissent pas : un job attend tous les jobs de l'étape
// précédente, ce qui donne à la fois le schéma et le code.

export type Langage = 'node' | 'python' | 'java';

export interface Projet {
  langage: Langage;
  version: string;
  branche: string;
}

export interface BlocPose {
  id: string;
  bloc: string;
  options: Record<string, string>;
}

export interface Job {
  id: string;
  titre: string;
  versions?: string[];
  blocs: BlocPose[];
}

export interface Etape {
  id: string;
  titre: string;
  jobs: Job[];
}

export interface Pipeline {
  projet: Projet;
  etapes: Etape[];
}

// Une position où insérer un bloc ou un job : au début (undefined) ou après un
// élément existant (id), dans une étape ou un job donné.
export interface Position {
  etape: string;
  job?: string;
  apres?: string;
}

export type Action =
  | { type: 'ajouter'; bloc: string; ou: Position }
  | { type: 'deplacer'; id: string; ou: Position }
  | { type: 'regler'; id: string; options: Record<string, string> }
  | { type: 'retirer'; id: string };

export type Appliquer =
  | { ok: true; modele: Pipeline }
  | { ok: false; raison: string };
