// Contrats partagés du site (spec, section 5 ; ADR-0002, 0007, 0008, 0009).
// Un outil est un module profond : description + fonction pure, jamais de HTML.

export type Famille = 'devops' | 'ia' | 'automatisation';
export type Public = 'P1' | 'P2' | 'P3';

export type Champ =
  | {
      type: 'texte';
      nom: string;
      libelle: string;
      exemple: string;
      secret?: boolean;
      avertissement?: string;
      multiligne?: boolean;
    }
  | { type: 'choix'; nom: string; libelle: string; options: string[]; exemple: string };

export type Entree = Record<string, string>;

export interface DonneesSite {
  // Réservé aux données chargées à la demande (aucune en v1).
}

export interface Contexte {
  maintenant: Date;
  donnees: DonneesSite;
}

export type Niveau = 'info' | 'attention' | 'danger';

export interface Alerte {
  niveau: Niveau;
  message: string;
  /** Titre affiché en gras à la place du libellé par défaut (Info/Attention/Danger). */
  titre?: string;
}

export type Sortie =
  | { type: 'phrase'; titre: string; texte: string }
  | { type: 'code'; titre: string; langage: string; texte: string; fichier?: string; boite?: boolean }
  | { type: 'tableau'; titre: string; colonnes: string[]; lignes: string[][] }
  | { type: 'graphe'; titre: string; graphe: Graphe }
  | { type: 'segments'; titre: string; segments: { texte: string; marque?: 'ajout' | 'retrait' | 'trouve' }[] }
  | { type: 'diagnostics'; titre: string; diagnostics: Diagnostic[] };

// Diagnostic d'un validateur : une ressource ou une ligne, un statut court
// (Correct, Non vérifiée, Erreur : Ligne X, colonne Y) et un message.
export interface Diagnostic {
  niveau: Niveau;
  titre: string;
  statut: string;
  chemin?: string;
  message: string;
}

export type Resultat =
  | { ok: true; sorties: Sortie[]; alertes: Alerte[] }
  | { ok: false; erreur: { titre?: string; message: string; ligne?: number; colonne?: number } };

export interface Outil {
  slug: string;
  titre: string;
  /** Titre complet du <title> pour la recherche ; défaut : le titre. */
  titreSeo?: string;
  resume: string;
  famille: Famille;
  publics: Public[];
  champs: Champ[];
  lies: string[];
  /** Court exemple affiché à droite de la ligne, sur l'accueil. */
  exempleAccueil?: string;
  /** Mise en page « lecture » du lot 2 : contenu plus étroit, dépliants larges. */
  lecture?: boolean;
  executer(entree: Entree, ctx: Contexte): Promise<Resultat>;
}

// Brique graphe (ADR-0007).
export interface Graphe {
  sens: 'LR' | 'TB';
  noeuds: Noeud[];
  liens: Lien[];
  groupes: Groupe[];
}
export interface Noeud {
  id: string;
  titre: string;
  detail?: string;
  genre: string;
  groupe?: string;
  alerte?: string;
}
export interface Lien {
  de: string;
  vers: string;
  libelle?: string;
  etat?: 'ok' | 'casse';
}
export interface Groupe {
  id: string;
  titre: string;
}
