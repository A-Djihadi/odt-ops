// Câblage de la page d'un outil : le formulaire alimente le Web Worker, le
// résultat est rendu dans la page. Aucune requête réseau hors de nos propres
// fichiers (schémas Kubernetes) ; seul « Ouvrir dans… » lit sessionStorage.
import { resultatVersNœuds, h } from './rendu.ts';
import { remplacer } from './rendu-dom.ts';
import { brancherDepots, relierErreurs, valeurChamp } from './depot.ts';
import { brancherExports } from './exports.ts';
import { recevoir } from './reception.ts';
import type { Resultat } from '../lib/types.ts';

const DELAI_LECTURE = 5000; // ms, outils de lecture (YAML, fichiers) — ADR-0011
const DELAI_AUTRE = 2000; // ms, autres outils
const DELAI_CHARGEMENT = 20_000; // ms, téléchargement d'un schéma sur un réseau lent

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
  // Vue choisie par l'utilisateur (comparateur) : gardée d'un calcul à l'autre.
  let vueChoisie: string | null = null;
  // Un résultat qui arrive pendant un appui dans la zone de résultat attend le
  // relâchement : sinon le bouton serait remplacé entre l'appui et le
  // relâchement, et le clic (vue, Copier) se perdrait.
  let enPression = false;
  let enAttente: Resultat | null = null;
  // Calculs envoyés au Worker et pas encore revenus.
  let enCours = 0;

  const erreursParChamp = [...racine.querySelectorAll<HTMLElement>('[data-erreur-champ]')];

  const afficherErreurChamp = (nom: string, texte: string | null): boolean => {
    const p = erreursParChamp.find((e) => e.dataset.erreurChamp === nom);
    const champ = form.querySelector<HTMLElement>(`[name="${CSS.escape(nom)}"]`);
    if (!p || !champ) return false;
    p.textContent = texte ?? '';
    p.hidden = texte === null;
    if (texte === null) champ.removeAttribute('aria-invalid');
    else champ.setAttribute('aria-invalid', 'true');
    relierErreurs(champ);
    return true;
  };

  const appliquerVue = () => {
    const bloc = resultat.querySelector<HTMLElement>('[data-differences]');
    if (!bloc || !vueChoisie) return;
    if (bloc.querySelector(`[data-vue="${CSS.escape(vueChoisie)}"]`)) choisirVue(bloc, vueChoisie);
  };

  const traiter = (r: Resultat) => {
    if (chrono) {
      clearTimeout(chrono);
      chrono = null;
    }
    if (enPression) {
      enAttente = r;
      return;
    }
    // Le résultat affiché correspond à la dernière saisie (exports).
    if (enCours === 0) delete resultat.dataset.calcul;
    for (const p of erreursParChamp) afficherErreurChamp(p.dataset.erreurChamp ?? '', null);
    if (!r.ok) {
      // Échec passager (schéma non chargé) : dans la zone de résultat, avec
      // « Réessayer ». Le champ n'est pas en faute.
      if (r.erreur.reessayer) {
        erreurChamp?.setAttribute('hidden', '');
        champPrincipal?.removeAttribute('aria-invalid');
        remplacer(resultat, [
          h('div', { class: 'notice danger', role: 'alert' }, [h('strong', {}, [r.erreur.titre ?? 'Erreur']), r.erreur.message]),
          h('button', { type: 'button', class: 'reessayer', 'data-reessayer': '' }, ['Réessayer']),
        ]);
        return;
      }
      if (r.erreur.champ && afficherErreurChamp(r.erreur.champ, `${r.erreur.titre ? `${r.erreur.titre} : ` : ''}${r.erreur.message}`)) {
        erreurChamp?.setAttribute('hidden', '');
        remplacer(resultat, []);
        brancherCopie(resultat);
        return;
      }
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
      if (champPrincipal?.dataset.erreurs !== undefined) relierErreurs(champPrincipal);
      erreurChamp?.setAttribute('hidden', '');
      remplacer(resultat, resultatVersNœuds(r));
      // Alertes rattachées à un champ (YAML illisible d'un côté) : sous ce champ.
      for (const a of r.alertes) {
        if (a.champ) afficherErreurChamp(a.champ, `${a.titre ? `${a.titre} : ` : ''}${a.message}`);
      }
      appliquerVue();
    }
    brancherCopie(resultat);
  };

  // Changement de vue sans recalcul : seuls aria-pressed et hidden bougent.
  resultat.addEventListener('click', (e) => {
    const bouton = (e.target as Element | null)?.closest?.('[data-vue]');
    const bloc = bouton?.closest<HTMLElement>('[data-differences]');
    if (!(bouton instanceof HTMLButtonElement) || !bloc) return;
    vueChoisie = bouton.dataset.vue ?? null;
    if (vueChoisie) choisirVue(bloc, vueChoisie);
  });
  resultat.addEventListener('pointerdown', () => {
    enPression = true;
  });
  const relacher = () => {
    if (!enPression) return;
    // Après le clic, qui suit pointerup dans la même tâche.
    setTimeout(() => {
      enPression = false;
      if (enAttente) {
        const r = enAttente;
        enAttente = null;
        traiter(r);
      }
    }, 0);
  };
  document.addEventListener('pointerup', relacher);
  document.addEventListener('pointercancel', relacher);

  const nouveauWorker = (): Worker => {
    const w = new Worker(new URL('../worker/executeur.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent) => {
      const message = e.data as { id: number; resultat?: Resultat; etape?: string };
      if (message.etape !== undefined) {
        if (message.id === id) afficherEtape(message.etape);
        return;
      }
      enCours = Math.max(0, enCours - 1);
      // Réponse d'un calcul dépassé (version changée pendant un chargement) :
      // ignorée, le calcul suivant est en route.
      if (message.id !== id || !message.resultat) return;
      enChargement = false;
      traiter(message.resultat);
    };
    w.onerror = () => {
      enCours = 0;
      traiter({ ok: false, erreur: { message: 'Le calcul a échoué. Vérifie ta saisie et réessaie.' } });
    };
    return w;
  };

  // Étape longue signalée par l'outil (chargement d'un schéma) : visible, et
  // le délai d'arrêt laisse au réseau le temps de répondre.
  let enChargement = false;
  const afficherEtape = (texte: string) => {
    enChargement = true;
    remplacer(resultat, [h('p', { role: 'status', class: 'chargement' }, [texte])]);
    armerChrono(id, DELAI_CHARGEMENT);
  };

  const armerChrono = (courant: number, duree: number) => {
    if (chrono) clearTimeout(chrono);
    chrono = setTimeout(() => {
      if (courant !== id) return;
      worker?.terminate();
      worker = null;
      enCours = 0;
      const charge = enChargement;
      enChargement = false;
      traiter(
        charge
          ? { ok: false, erreur: { titre: 'Schéma indisponible', message: 'Vérifie ta connexion puis réessaie.', reessayer: true } }
          : { ok: false, erreur: { message: messageArret(delai) } },
      );
    }, duree);
  };

  const executer = () => {
    const entree: Record<string, string> = {};
    for (const champ of form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('[name]')) {
      entree[champ.name] = valeurChamp(champ);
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
    resultat.dataset.calcul = '';
    enCours += 1;
    id += 1;
    enChargement = false;
    if (!worker) worker = nouveauWorker();
    worker.postMessage({ id, slug, entree, maintenant: new Date().toISOString() });
    armerChrono(id, delai);
  };

  // « Réessayer » après l'échec du chargement d'un schéma : un Worker neuf,
  // car un import raté peut rester en échec dans l'ancien.
  resultat.addEventListener('click', (e) => {
    if (!(e.target as Element | null)?.closest?.('[data-reessayer]')) return;
    worker?.terminate();
    worker = null;
    enCours = 0;
    derniereEntree = '';
    executer();
  });

  form.addEventListener('input', executer);
  form.addEventListener('change', executer);
  brancherDepots(racine);
  brancherExports(resultat);
  // Le résultat de l'exemple est déjà dans le HTML servi (généré au build).
  // On branche seulement la copie : le Worker, et la bibliothèque YAML qu'il
  // charge, ne démarrent qu'à la première saisie. Le champ principal reste
  // câblé via les écouteurs input/change ci-dessus.
  brancherCopie(resultat);

  // « Ouvrir dans… » : texte reçu d'un autre outil, lu puis effacé, analysé
  // tout de suite, avec sa provenance.
  const recu = recevoir(sessionStorage, slug);
  const champRecu = recu ? form.querySelector<HTMLTextAreaElement>(`textarea[name="${CSS.escape(recu.champ)}"]`) : null;
  if (recu && champRecu) {
    champRecu.value = recu.texte;
    const provenance = racine.querySelector<HTMLElement>('[data-provenance]');
    if (provenance) {
      provenance.textContent = recu.provenance;
      provenance.hidden = false;
    }
    executer();
  }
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
    navigator.clipboard.writeText(texte).then(
      () => {
        if (span) {
          span.textContent = 'Copié';
          setTimeout(() => {
            if (span) span.textContent = libelle;
          }, 2000);
        }
      },
      () => {
        // Presse-papiers refusé (permission, contexte non sûr) : on le dit.
        if (span) {
          span.textContent = 'Copie refusée';
          setTimeout(() => {
            if (span) span.textContent = libelle;
          }, 2000);
        }
      },
    );
  });
}

// Vue du comparateur : un seul panneau visible, son bouton pressé.
export function choisirVue(bloc: HTMLElement, vue: string): void {
  for (const b of bloc.querySelectorAll<HTMLElement>('[data-vue]')) {
    b.setAttribute('aria-pressed', String(b.dataset.vue === vue));
  }
  for (const p of bloc.querySelectorAll<HTMLElement>('[data-panneau]')) p.hidden = p.dataset.panneau !== vue;
}

// Texte copié depuis le comparateur : la vue visible, une ligne par ligne
// affichée (barre de document, changement, ligne ou note), telle qu'à l'écran.
export function texteDifferences(bloc: HTMLElement): string {
  const panneau = bloc.querySelector<HTMLElement>('[data-panneau]:not([hidden])');
  if (!panneau) return '';
  return [...panneau.querySelectorAll<HTMLElement>('.bar, .change, p, .segments > code')]
    .map((el) =>
      el.matches('.bar, .change')
        ? [...el.children].map((c) => c.textContent ?? '').join(' ')
        : (el.textContent ?? ''),
    )
    .join('\n');
}

// Texte qu'un bouton « Copier » place dans le presse-papiers. Pour une sortie
// `code`, c'est exactement le texte affiché — indentation, retours à la ligne
// et espaces internes compris, sans titre ni numéros de ligne (la marge porte
// aria-hidden). Les autres sorties (phrase) gardent une normalisation simple.
export function texteACopier(bouton: HTMLElement, racine: HTMLElement): string {
  const differences = bouton.closest<HTMLElement>('[data-differences]');
  if (differences) return texteDifferences(differences);
  // Rapport du validateur : la barre puis une ligne par diagnostic.
  const rapport = bouton.closest<HTMLElement>('[data-rapport]');
  if (rapport) {
    const net = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    const bar = [...rapport.querySelectorAll(':scope > .bar > :not(button)')].map(net).join(' · ');
    const lignes = [...rapport.querySelectorAll(':scope > .diagnostic')].map((d) => [...d.children].map(net).join(' · '));
    return [bar, ...lignes].join('\n');
  }
  const bloc = bouton.closest<HTMLElement>('.box, section');
  const code = bloc?.querySelector('pre:not([aria-hidden])');
  if (code) return code.textContent ?? '';
  const source = (bouton.closest<HTMLElement>('.result, section') ?? racine).cloneNode(true) as HTMLElement;
  source.querySelectorAll('button, [data-copy]').forEach((b) => b.remove());
  return (source.textContent ?? '').replace(/\s+/g, ' ').trim();
}
