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
      /** Dépôt de fichier (glisser ou bouton) sous le champ ; taille maximale en octets. */
      depot?: { tailleMax: number };
    }
  | { type: 'choix'; nom: string; libelle: string; options: string[]; exemple: string };

export type Entree = Record<string, string>;

export interface DonneesSite {
  // Réservé aux données chargées à la demande (aucune en v1).
}

export interface Contexte {
  maintenant: Date;
  donnees: DonneesSite;
  /** Étape longue en cours (chargement d'un schéma) : la page l'affiche et patiente. */
  signaler?: (etape: string) => void;
}

export type Niveau = 'info' | 'succes' | 'attention' | 'danger';

export interface Alerte {
  niveau: Niveau;
  message: string;
  /** Titre affiché en gras à la place du libellé par défaut (Info/Attention/Danger). */
  titre?: string;
  /** Champ concerné : l'alerte s'affiche sous ce champ, pas dans le résultat. */
  champ?: string;
}

export type Sortie =
  | { type: 'phrase'; titre: string; texte: string }
  | { type: 'code'; titre: string; langage: string; texte: string; fichier?: string; boite?: boolean }
  | { type: 'tableau'; titre: string; colonnes: string[]; lignes: string[][] }
  | { type: 'graphe'; titre: string; graphe: Graphe }
  | { type: 'segments'; titre: string; segments: { texte: string; marque?: 'ajout' | 'retrait' | 'trouve' }[] }
  | {
      type: 'diagnostics';
      /** « 3 documents ». */
      titre: string;
      /** « 1 erreur, 1 non vérifiée », à droite de la barre. */
      resume?: string;
      diagnostics: Diagnostic[];
      /** « Voir la ligne en erreur » : lignes autour de la première erreur, ou la raison du masquage. */
      extrait?: { lignes?: { numero: number; texte: string; erreur?: boolean }[]; masque?: string };
    }
  | {
      type: 'infra';
      /** « 12 ressources ». */
      titre: string;
      /** Format détecté et namespace ou réseaux. */
      detail: string;
      /** Liens cassés et autres avis, en tête de la boîte. */
      avis: Alerte[];
      groupes: GroupeInfra[];
      /** Une ligne par lien du graphe, pour « Lire les dépendances ». */
      lecture: string[];
      /** Exports produits depuis le même graphe. */
      exports?: { svg: string; mermaid: string };
      /** Message à la place des exports (schéma trop grand). */
      sansExport?: string;
    }
  | {
      type: 'differences';
      titre: string;
      /** Vue ouverte d'abord. */
      vue: VueDiff;
      /** Vue par chemin (YAML, JSON), absente pour du texte libre. */
      chemins?: GroupeChemin[];
      lignes: LigneDiff[];
      mots: LigneMots[];
      /** Lignes modifiées non affichées au-delà de la limite d'affichage. */
      masquees?: number;
      /** Changements par chemin non affichés au-delà de la même limite. */
      cheminsMasques?: number;
    };

export type VueDiff = 'chemin' | 'ligne' | 'mot';

// Un document (ou le fichier entier) et ses changements par chemin. Une
// valeur absente (undefined) veut dire « clé absente de ce côté ».
export interface GroupeChemin {
  titre: string;
  detail: string;
  changements: Changement[];
  etat?: 'ajoute' | 'retire';
}
export interface Changement {
  chemin: string;
  avant?: string;
  apres?: string;
  /** Valeur d'un Secret : jamais affichée. */
  masque?: boolean;
}
export interface LigneDiff {
  signe: '+' | '−';
  numero: number;
  texte: string;
}
export interface LigneMots {
  numero: number;
  /** Ligne entière retirée ou ajoutée ; absent si la ligne est modifiée. */
  signe?: '+' | '−';
  morceaux: { texte: string; marque?: 'ajout' | 'retrait' }[];
}

// Visualiseur d'infra : une section par application, rendue depuis le graphe.
export interface GroupeInfra {
  /** « Namespace : atelier », absent s'il n'y a qu'un groupe. */
  titre?: string;
  sections: SectionInfra[];
  notes: { titre: string; message: string }[];
}
export interface SectionInfra {
  titre: string;
  etapes: EtapeInfra[];
  deps: DependanceInfra[];
}
export type EtapeInfra =
  | { noeuds: { titre: string; detail?: string; absent?: boolean }[] }
  | { lien: string; casse?: boolean };
export interface DependanceInfra {
  moyen: string;
  type: string;
  nom: string;
  etat: string;
  casse?: boolean;
}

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
  | {
      ok: false;
      erreur: {
        titre?: string;
        message: string;
        ligne?: number;
        colonne?: number;
        champ?: string;
        /** Échec passager (schéma non chargé) : la page propose « Réessayer ». */
        reessayer?: boolean;
      };
    };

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
  /** Phrase sous le titre de la page, si elle diffère du résumé. */
  chapeau?: string;
  /** « sources » : saisie étroite à gauche, résultat large à droite (visualiseur d'infra). */
  disposition?: 'sources';
  /** Guide lié, affiché seulement quand il est publié. */
  guide?: { chemin: string; titre: string };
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
