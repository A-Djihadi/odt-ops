// « Ouvrir dans… » (ADR-0011) : un outil passe un texte à un autre par
// sessionStorage, une seule fois. L'outil cible lit, efface, puis analyse
// dès l'arrivée et affiche la provenance. Le générateur de manifest (ticket
// 12) écrit avec `envoyer`.
export const CLE_OUVRIR = 'odt-ops:ouvrir-dans';

export interface Envoi {
  /** Slug de l'outil qui reçoit. */
  cible: string;
  /** Nom du champ à remplir. */
  champ: string;
  texte: string;
  /** Slug de l'outil qui envoie. */
  source: string;
}

const PROVENANCES: Record<string, string> = {
  'generateur-manifest': 'Manifest reçu du générateur',
};

type Stockage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function envoyer(stockage: Stockage, envoi: Envoi): void {
  stockage.setItem(CLE_OUVRIR, JSON.stringify(envoi));
}

export function recevoir(stockage: Stockage, slug: string): { champ: string; texte: string; provenance: string } | null {
  let brut: string | null;
  try {
    brut = stockage.getItem(CLE_OUVRIR);
  } catch {
    return null; // stockage refusé (navigation privée stricte)
  }
  if (brut === null) return null;
  let envoi: Partial<Envoi>;
  try {
    envoi = JSON.parse(brut) as Partial<Envoi>;
  } catch {
    stockage.removeItem(CLE_OUVRIR);
    return null;
  }
  if (envoi.cible !== slug) return null; // pour un autre outil : il le lira
  stockage.removeItem(CLE_OUVRIR);
  if (typeof envoi.champ !== 'string' || typeof envoi.texte !== 'string') return null;
  return {
    champ: envoi.champ,
    texte: envoi.texte,
    provenance: PROVENANCES[envoi.source ?? ''] ?? 'Texte reçu d’un autre outil',
  };
}
