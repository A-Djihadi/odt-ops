// Moteur d'exécution des outils dans un Web Worker (ADR-0002, ADR-0011).
// Le fil principal arrête ce worker après un délai court : 5 s pour les outils
// de lecture, 2 s pour les autres.
import { outils } from '../outils/index.ts';

const TAILLE_MAX = 1_000_000; // 1 Mo : garde générale ; chaque outil porte sa propre limite

self.onmessage = (e: MessageEvent) => {
  const { id, slug, entree, maintenant } = (e.data ?? {}) as {
    id?: number;
    slug: string;
    entree: Record<string, string>;
    maintenant: string;
  };
  void executer(slug, entree, maintenant, id ?? 0);
};

// Chaque message porte l'identifiant du calcul : la page ignore la réponse
// d'un calcul dépassé (version changée pendant le chargement d'un schéma).
function repondre(id: number, resultat: unknown): void {
  self.postMessage({ id, resultat });
}

async function executer(slug: string, entree: Record<string, string>, maintenant: string, id: number): Promise<void> {
  // Entrée de test : boucle sans fin, pour prouver l'arrêt après 2 s.
  if (slug === '__boucle__') {
    for (;;) {
      /* volontairement bloquant */
    }
  }
  const outil = outils.find((o) => o.slug === slug);
  if (!outil) {
    repondre(id, { ok: false, erreur: { message: `Outil introuvable : ${slug}` } });
    return;
  }
  // Refuse un champ de plus de 1 Mo avant de le lire. La limite compte par
  // champ : deux fichiers de 0,6 Mo passent, comme la page l'annonce.
  const trop = Object.entries(entree ?? {}).find(([, v]) => new TextEncoder().encode(String(v)).length > TAILLE_MAX);
  if (trop) {
    const mo = (new TextEncoder().encode(String(trop[1])).length / 1_000_000).toFixed(1).replace('.', ',');
    repondre(id, {
      ok: false,
      erreur: { champ: trop[0], titre: 'Texte trop lourd', message: `${mo} Mo reçus. Limite : 1 Mo. Raccourcis le texte.` },
    });
    return;
  }
  try {
    const resultat = await outil.executer(entree ?? {}, {
      maintenant: new Date(maintenant),
      donnees: {},
      signaler: (etape) => self.postMessage({ id, etape }),
    });
    repondre(id, resultat);
  } catch (err) {
    repondre(id, {
      ok: false,
      erreur: { message: err instanceof Error ? err.message : String(err) },
    });
  }
}
