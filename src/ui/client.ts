// Câblage de la page d'un outil : le formulaire alimente le Web Worker, le
// résultat est rendu dans la page. Aucune requête réseau, aucun stockage.
import { resultatVersNœuds } from './rendu.ts';
import { remplacer } from './rendu-dom.ts';
import type { Resultat } from '../lib/types.ts';

const DELAI_LECTURE = 5000; // ms, outils de lecture (YAML, fichiers) — ADR-0011
const DELAI_AUTRE = 2000; // ms, autres outils

export function delaiArret(lecture: boolean): number {
  return lecture ? DELAI_LECTURE : DELAI_AUTRE;
}

export function messageArret(delai: number): string {
  return `Calcul arrêté après ${delai / 1000} s. Essaie avec moins de données.`;
}

export function demarrer(racine: HTMLElement): void {
  const form = racine.querySelector('form');
  const resultat = racine.querySelector<HTMLElement>('[data-resultat]');
  const champPrincipal = racine.querySelector<HTMLElement>('[data-champ-principal]');
  const erreurChamp = racine.querySelector<HTMLElement>('[data-erreur]');
  if (!form || !resultat) return;
  const slug = racine.dataset.outil ?? '';
  // Le délai d'arrêt dépend de la mise en page « lecture » (outil.lecture) :
  // 5 s pour les YAML/fichiers, 2 s pour les autres.
  const delai = delaiArret(racine.classList.contains('lecture'));

  let worker: Worker | null = null;
  let chrono: ReturnType<typeof setTimeout> | null = null;
  let id = 0;
  let derniereEntree = '';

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
    // Une entrée identique à la dernière exécutée ne relance ni le calcul ni le
    // rendu. C'est le `change` qui suit la saisie quand on clique hors du champ
    // (vers « Copier ») : sans ce garde, le bouton est remplacé entre l'appui et
    // le relâchement et le clic se perd. Le `change` reste utile pour les listes
    // déroulantes et le remplissage automatique, dont la valeur a réellement
    // changé et diffère donc du dernier instantané.
    const instantane = JSON.stringify(entree);
    if (instantane === derniereEntree) return;
    derniereEntree = instantane;
    id += 1;
    const courant = id;
    if (!worker) worker = nouveauWorker();
    worker.postMessage({ slug, entree, maintenant: new Date().toISOString() });
    if (chrono) clearTimeout(chrono);
    chrono = setTimeout(() => {
      if (courant !== id) return;
      worker?.terminate();
      worker = null;
      traiter({ ok: false, erreur: { message: messageArret(delai) } });
    }, delai);
  };

  form.addEventListener('input', executer);
  form.addEventListener('change', executer);
  // Le résultat de l'exemple est déjà dans le HTML servi (généré au build).
  // On branche seulement la copie : le Worker, et la bibliothèque YAML qu'il
  // charge, ne démarrent qu'à la première saisie. Le champ principal reste
  // câblé via les écouteurs input/change ci-dessus.
  brancherCopie(resultat);
}

export function brancherCopie(racine: HTMLElement): void {
  // Écoute par délégation sur le conteneur : un re-rendu remplace les boutons
  // (les enfants), pas le conteneur, donc un seul écouteur survit à tous les
  // rendus. Le marqueur empêche d'empiler des écouteurs identiques.
  if (racine.dataset.copieBranchee !== undefined) return;
  racine.dataset.copieBranchee = '';
  racine.addEventListener('click', (e) => {
    const bouton = (e.target as Element | null)?.closest?.('[data-copy]');
    if (!(bouton instanceof HTMLButtonElement)) return;
    const texte = texteACopier(bouton, racine);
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

// Texte qu'un bouton « Copier » place dans le presse-papiers. Pour une sortie
// `code`, c'est exactement le texte affiché — indentation, retours à la ligne
// et espaces internes compris, sans titre ni numéros de ligne (la marge porte
// aria-hidden). Les autres sorties (phrase) gardent une normalisation simple.
export function texteACopier(bouton: HTMLElement, racine: HTMLElement): string {
  const bloc = bouton.closest<HTMLElement>('.box, section');
  const code = bloc?.querySelector('pre:not([aria-hidden])');
  if (code) return code.textContent ?? '';
  const source = (bouton.closest<HTMLElement>('.result, section') ?? racine).cloneNode(true) as HTMLElement;
  source.querySelectorAll('button, [data-copy]').forEach((b) => b.remove());
  return (source.textContent ?? '').replace(/\s+/g, ' ').trim();
}
