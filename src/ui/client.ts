// Câblage de la page d'un outil : le formulaire alimente le Web Worker, le
// résultat est rendu dans la page. Aucune requête réseau, aucun stockage.
import { resultatVersNœuds } from './rendu.ts';
import { remplacer } from './rendu-dom.ts';
import type { Resultat } from '../lib/types.ts';

const DELAI = 2000; // ms, avant arrêt du worker (ADR-0011)

export function demarrer(racine: HTMLElement): void {
  const form = racine.querySelector('form');
  const resultat = racine.querySelector<HTMLElement>('[data-resultat]');
  const champPrincipal = racine.querySelector<HTMLElement>('[data-champ-principal]');
  const erreurChamp = racine.querySelector<HTMLElement>('[data-erreur]');
  if (!form || !resultat) return;
  const slug = racine.dataset.outil ?? '';

  let worker: Worker | null = null;
  let chrono: ReturnType<typeof setTimeout> | null = null;
  let id = 0;

  const traiter = (r: Resultat) => {
    if (chrono) {
      clearTimeout(chrono);
      chrono = null;
    }
    if (!r.ok) {
      if (champPrincipal) {
        champPrincipal.setAttribute('aria-invalid', 'true');
        if (erreurChamp) champPrincipal.setAttribute('aria-describedby', erreurChamp.id);
      }
      if (erreurChamp) {
        // Une erreur positionnée affiche « Ligne X, colonne Y », sinon son
        // titre éventuel (ex. « Trop d'alias YAML »), puis le message.
        const prefixe = r.erreur.ligne
          ? `Ligne ${r.erreur.ligne}, colonne ${r.erreur.colonne ?? 1} : `
          : (r.erreur.titre ? `${r.erreur.titre} : ` : '');
        erreurChamp.textContent = prefixe + r.erreur.message;
        erreurChamp.removeAttribute('hidden');
      }
      remplacer(resultat, []);
    } else {
      champPrincipal?.removeAttribute('aria-invalid');
      champPrincipal?.removeAttribute('aria-describedby');
      erreurChamp?.setAttribute('hidden', '');
      remplacer(resultat, resultatVersNœuds(r));
    }
    brancherCopie(resultat);
  };

  const nouveauWorker = (): Worker => {
    const w = new Worker(new URL('../worker/executeur.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent) => traiter(e.data as Resultat);
    w.onerror = () => traiter({ ok: false, erreur: { message: 'Le calcul a échoué. Vérifie ta saisie et réessaie.' } });
    return w;
  };

  const executer = () => {
    const entree: Record<string, string> = {};
    for (const champ of form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('[name]')) {
      entree[champ.name] = champ.value;
    }
    id += 1;
    const courant = id;
    if (!worker) worker = nouveauWorker();
    worker.postMessage({ slug, entree, maintenant: new Date().toISOString() });
    if (chrono) clearTimeout(chrono);
    chrono = setTimeout(() => {
      if (courant !== id) return;
      worker?.terminate();
      worker = null;
      traiter({ ok: false, erreur: { message: 'Calcul arrêté après 2 s. Essaie avec moins de données.' } });
    }, DELAI);
  };

  form.addEventListener('input', executer);
  form.addEventListener('change', executer);
  // Le résultat de l'exemple est déjà dans le HTML servi (généré au build).
  // On branche seulement la copie : le Worker, et la bibliothèque YAML qu'il
  // charge, ne démarrent qu'à la première saisie. Le champ principal reste
  // câblé via les écouteurs input/change ci-dessus.
  brancherCopie(resultat);
}

function brancherCopie(racine: HTMLElement): void {
  for (const bouton of racine.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
    bouton.addEventListener('click', () => {
      const bloc = bouton.closest('.result, section') ?? racine;
      const clone = bloc.cloneNode(true) as HTMLElement;
      clone.querySelectorAll('button, [data-copy]').forEach((b) => b.remove());
      const texte = (clone.textContent ?? '').replace(/\s+/g, ' ').trim();
      const libelle = bouton.dataset.label ?? 'Copier';
      const span = bouton.querySelector('span');
      void navigator.clipboard.writeText(texte).then(() => {
        if (span) {
          span.textContent = 'Copié';
          setTimeout(() => {
            if (span) span.textContent = libelle;
          }, 2000);
        }
      });
    });
  }
}
