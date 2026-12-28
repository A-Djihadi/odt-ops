// Moteur d'exécution des outils dans un Web Worker (ADR-0002, ADR-0011).
// Le fil principal arrête ce worker après 2 s en cas de calcul bloquant.
import { outils } from '../outils/index.ts';

const TAILLE_MAX = 400_000; // 400 Ko : la lecture d'un YAML tient sous 2 s dans le navigateur

self.onmessage = (e: MessageEvent) => {
  const { slug, entree, maintenant } = (e.data ?? {}) as {
    slug: string;
    entree: Record<string, string>;
    maintenant: string;
  };
  void executer(slug, entree, maintenant);
};

async function executer(slug: string, entree: Record<string, string>, maintenant: string): Promise<void> {
  // Entrée de test : boucle sans fin, pour prouver l'arrêt après 2 s.
  if (slug === '__boucle__') {
    for (;;) {
      /* volontairement bloquant */
    }
  }
  const outil = outils.find((o) => o.slug === slug);
  if (!outil) {
    self.postMessage({ ok: false, erreur: { message: `Outil introuvable : ${slug}` } });
    return;
  }
  // Refuse une entrée de plus de 400 Ko avant de la lire.
  const taille = new TextEncoder().encode(JSON.stringify(entree ?? {})).length;
  if (taille > TAILLE_MAX) {
    self.postMessage({
      ok: false,
      erreur: { message: 'Ta saisie dépasse 400 Ko. Raccourcis le texte.' },
    });
    return;
  }
  try {
    const resultat = await outil.executer(entree ?? {}, {
      maintenant: new Date(maintenant),
      donnees: {},
    });
    self.postMessage(resultat);
  } catch (err) {
    self.postMessage({
      ok: false,
      erreur: { message: err instanceof Error ? err.message : String(err) },
    });
  }
}
