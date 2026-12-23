// Constructeur interactif côté navigateur (ADR-0008) : palette, composition,
// schéma et code en direct. Bouton, clavier et glisser-déposer produisent la
// même Action ; chaque déplacement est annoncé par aria-live. Aucun secret.
// Le DOM est construit avec createElement/textContent, jamais innerHTML.
import Sortable from 'sortablejs';
import { constructeur, generer } from '../outils/constructeur-pipeline/constructeur.ts';
import { CATALOGUE, familleBlocs, blocParId } from '../outils/constructeur-pipeline/catalogue.ts';
import { appliquer, graphe } from '../outils/constructeur-pipeline/appliquer.ts';
import type { Pipeline, BlocPose } from '../outils/constructeur-pipeline/modele.ts';
import { VERSIONS } from '../outils/constructeur-pipeline/versions.ts';

const FAMILLES_ORDRE = ['Sécurité', 'Projet', 'Vérification', 'Livraison'];

// Nom lisible d'un bloc remplaçant, pour les messages (« Semgrep »).
function nomRemplacant(id: string): string {
  const noms: Record<string, string> = { semgrep: 'Semgrep' };
  return noms[id] ?? blocParId(id)?.titre ?? id;
}

// --- Construction DOM sans innerHTML ---
type Enfant = Node | string;

function el(balise: string, attributs: Record<string, string> = {}, enfants: Enfant[] = []): HTMLElement {
  const n = document.createElement(balise);
  for (const [k, v] of Object.entries(attributs)) n.setAttribute(k, v);
  for (const e of enfants) n.append(typeof e === 'string' ? document.createTextNode(e) : e);
  return n;
}

export function demarrerConstructeur(racine: HTMLElement, cible: string): void {
  const annonce = racine.querySelector<HTMLElement>('[data-annonce]');
  const dire = (message: string) => {
    if (annonce) annonce.textContent = message;
  };

  let modele: Pipeline = JSON.parse(JSON.stringify(constructeur.exemple)) as Pipeline;
  let annule: Pipeline | null = null;

  const palette = racine.querySelector<HTMLElement>('[data-palette]');
  const compositionEl = racine.querySelector<HTMLElement>('[data-composition]');
  const schemaEl = racine.querySelector<HTMLElement>('[data-schema]');
  const codeEl = racine.querySelector<HTMLElement>('[data-code]');
  const optionsEl = racine.querySelector<HTMLElement>('[data-options]');
  if (!palette || !compositionEl || !schemaEl || !codeEl) return;
  const composition = compositionEl;
  const schema = schemaEl;
  const code = codeEl;

  // --- Rendu ---

  function blocHtml(b: BlocPose): HTMLElement {
    const bloc = blocParId(b.bloc);
    const detail = bloc?.champs.map((c) => `${c.nom}=${b.options[c.nom] ?? ''}`).join(' ');
    const li = el('li', { class: 'bloc', 'data-bloc': b.id });
    li.append(el('span', { class: 'poignee', 'aria-hidden': 'true' }, ['⠿']));
    const bouton = el('button', { type: 'button', 'data-action': 'options', 'data-id': b.id }, [bloc?.titre ?? b.bloc]);
    if (detail) bouton.append(el('small', {}, [` · ${detail}`]));
    li.append(bouton);
    li.append(el('button', { type: 'button', 'data-action': 'retirer-bloc', 'data-id': b.id }, ['Retirer']));
    return li;
  }

  function renduComposition(): void {
    const frag = document.createDocumentFragment();
    for (const e of modele.etapes) {
      const section = el('section', { class: 'etape', 'data-etape': e.id });
      section.append(el('h2', {}, [e.titre]));
      const listeJobs = el('ul', { class: 'jobs', 'data-etape-list': e.id });
      for (const j of e.jobs) {
        const li = el('li', { class: 'job', 'data-job': j.id });
        const titre = el('div', { class: 'job-titre' });
        titre.append(el('strong', {}, [j.titre]));
        titre.append(el('button', { type: 'button', 'data-action': 'retirer-job', 'data-id': j.id }, ['Retirer']));
        li.append(titre);
        const listeBlocs = el('ul', { class: 'blocs', 'data-job-list': j.id });
        for (const b of j.blocs) listeBlocs.append(blocHtml(b));
        li.append(listeBlocs);
        listeJobs.append(li);
      }
      section.append(listeJobs);
      frag.append(section);
    }
    composition.replaceChildren(frag);
  }

  function renduSchema(): void {
    const g = graphe(modele);
    const frag = document.createDocumentFragment();
    const conteneur = el('div', { class: 'graph' });
    for (const gr of g.groupes) {
      const noeuds = g.noeuds.filter((n) => n.groupe === gr.id);
      conteneur.append(el('div', { class: 'stage' }, [gr.titre + (noeuds.length > 1 ? ` · ${noeuds.length} jobs en parallèle` : '')]));
      const jobs = el('div', { class: 'jobs', role: 'group', 'aria-label': gr.titre });
      for (const n of noeuds) {
        const b = el('button', {
          type: 'button',
          class: `node${n.genre === 'gate' ? ' gate' : ''}`,
          'data-action': 'options-job',
          'data-id': n.id,
        });
        b.append(el('strong', {}, [n.titre]));
        b.append(el('small', {}, [n.detail ?? '']));
        jobs.append(b);
      }
      conteneur.append(jobs);
    }
    frag.append(conteneur);
    schema.replaceChildren(frag);
  }

  function renduCode(): void {
    const r = generer(modele, cible);
    const texte = r.ok ? (r.sorties.find((s) => s.type === 'code') as { texte: string } | undefined)?.texte ?? '' : '';
    const cibleDef = constructeur.cibles.find((c) => c.id === cible);
    const frag = document.createDocumentFragment();
    const barre = el('div', { class: 'bar' });
    barre.append(el('strong', {}, [cibleDef?.fichier ?? '']));
    const copier = el('button', { type: 'button', 'data-action': 'copier' });
    copier.append(el('span', { 'aria-live': 'polite' }, ['Copier']));
    barre.append(copier);
    const lien = el('a', { download: cibleDef?.fichier ?? 'ci.yml', 'data-action': 'telecharger', href: '#' }, ['Télécharger']);
    barre.append(lien);
    frag.append(barre);
    const pre = el('pre', { tabindex: '0', 'aria-label': 'Code généré' });
    pre.append(el('code', {}, [texte]));
    frag.append(pre);
    frag.append(el('p', {}, [`Versions relevées le ${VERSIONS.releve}. À régler chez toi : les secrets (jetons, KUBECONFIG), le registre de l'image et l'environnement de déploiement.`]));
    code.replaceChildren(frag);
  }

  function rendre(): void {
    renduComposition();
    renduSchema();
    renduCode();
  }

  // --- Actions (bouton, clavier, glisser-déposer : même Action) ---

  function choisirEtapePourGate(): string {
    return modele.etapes[0]?.id ?? '';
  }

  function appliquerAction(action: Parameters<typeof appliquer>[1]): void {
    annule = JSON.parse(JSON.stringify(modele)) as Pipeline;
    const r = appliquer(modele, action);
    if (r.ok) {
      modele = r.modele;
      rendre();
      dire(libelleAction(action));
    } else {
      dire(r.raison);
      montrerOptions('');
    }
  }

  function libelleAction(a: Parameters<typeof appliquer>[1]): string {
    switch (a.type) {
      case 'ajouter':
        return `Bloc ${blocParId(a.bloc)?.titre ?? a.bloc} ajouté.`;
      case 'retirer':
        return 'Bloc retiré.';
      case 'deplacer':
        return 'Bloc déplacé.';
      case 'regler':
        return 'Options enregistrées.';
    }
  }

  function montrerOptions(id: string): void {
    if (!optionsEl) return;
    let pose: BlocPose | undefined;
    for (const e of modele.etapes) for (const j of e.jobs) for (const b of j.blocs) if (b.id === id) pose = b;
    if (!pose) {
      optionsEl.replaceChildren();
      return;
    }
    const bloc = blocParId(pose.bloc);
    if (!bloc || bloc.champs.length === 0) {
      optionsEl.replaceChildren(el('p', {}, ["Ce bloc n'a pas d'option."]));
      return;
    }
    const form = el('form', { 'data-options-form': '', 'data-id': id });
    for (const c of bloc.champs) {
      const label = el('label', {}, [c.libelle]);
      if (c.type === 'choix') {
        const select = el('select', { name: c.nom });
        for (const o of c.options) {
          const opt = el('option', {}, [o]);
          if (o === pose.options[c.nom]) opt.setAttribute('selected', '');
          select.append(opt);
        }
        label.append(select);
      } else {
        label.append(el('input', { type: 'text', name: c.nom, value: pose.options[c.nom] ?? '', spellcheck: 'false' }));
      }
      form.append(label);
    }
    const actions = el('div', { class: 'actions' });
    actions.append(el('button', { type: 'submit' }, ['Enregistrer']));
    actions.append(el('button', { type: 'button', 'data-action': 'annuler-options' }, ['Annuler']));
    form.append(actions);
    optionsEl.replaceChildren(form);
  }

  // --- Écouteurs ---

  racine.addEventListener('click', (ev) => {
    const elementClique = ev.target as HTMLElement;
    const bouton = elementClique.closest<HTMLElement>('[data-action]');
    if (!bouton) return;
    const action = bouton.dataset.action;
    const id = bouton.dataset.id ?? '';

    switch (action) {
      case 'ajouter':
        appliquerAction({ type: 'ajouter', bloc: id, ou: { etape: choisirEtapePourGate() } });
        break;
      case 'retirer-bloc':
      case 'retirer-job':
        appliquerAction({ type: 'retirer', id });
        break;
      case 'options':
        montrerOptions(id);
        break;
      case 'options-job': {
        const jobTrouve = modele.etapes.flatMap((e) => e.jobs).find((j) => j.id === id);
        if (jobTrouve && jobTrouve.blocs[0]) montrerOptions(jobTrouve.blocs[0].id);
        break;
      }
      case 'annuler-options':
        if (annule) {
          modele = JSON.parse(JSON.stringify(annule)) as Pipeline;
          rendre();
          dire('Modifications annulées.');
        }
        montrerOptions('');
        break;
      case 'copier': {
        const r = generer(modele, cible);
        const texte = r.ok ? (r.sorties.find((s) => s.type === 'code') as { texte: string } | undefined)?.texte ?? '' : '';
        const span = bouton.querySelector('span');
        void navigator.clipboard.writeText(texte).then(() => {
          if (span) {
            span.textContent = 'Copié';
            setTimeout(() => {
              if (span) span.textContent = 'Copier';
            }, 2000);
          }
        });
        break;
      }
      case 'telecharger': {
        const r = generer(modele, cible);
        const texte = r.ok ? (r.sorties.find((s) => s.type === 'code') as { texte: string } | undefined)?.texte ?? '' : '';
        const a = bouton as HTMLAnchorElement;
        a.href = URL.createObjectURL(new Blob([texte], { type: 'text/yaml' }));
        break;
      }
      default:
        break;
    }
  });

  racine.addEventListener('submit', (ev) => {
    const form = (ev.target as HTMLElement).closest<HTMLFormElement>('[data-options-form]');
    if (!form) return;
    ev.preventDefault();
    const id = form.dataset.id ?? '';
    const options: Record<string, string> = {};
    for (const champ of form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[name]')) {
      options[champ.name] = champ.value;
    }
    appliquerAction({ type: 'regler', id, options });
    montrerOptions('');
  });

  // Palette : un bouton par bloc, groupé par famille.
  const familles = familleBlocs(CATALOGUE)
    .filter((f) => FAMILLES_ORDRE.includes(f))
    .sort((a, b) => FAMILLES_ORDRE.indexOf(a) - FAMILLES_ORDRE.indexOf(b));
  const paletteFrag = document.createDocumentFragment();
  for (const fam of familles) {
    paletteFrag.append(el('small', {}, [fam]));
    const groupe = el('div', { class: 'palette-famille' });
    for (const b of CATALOGUE.filter((x) => x.famille === fam)) {
      const inutileIci = b.technos && !b.technos.includes(cible);
      const attributs: Record<string, string> = { type: 'button', 'data-action': 'ajouter', 'data-id': b.id };
      if (inutileIci) {
        attributs.disabled = '';
        attributs.title = b.remplace ? `Non pris en charge ici. Utilise ${nomRemplacant(b.remplace)}.` : 'Non pris en charge ici.';
      }
      groupe.append(el('button', attributs, [b.titre]));
    }
    paletteFrag.append(groupe);
  }
  palette.replaceChildren(paletteFrag);

  // Glisser-déposer : produit la même Action que « monter/descendre ».
  for (const liste of composition.querySelectorAll<HTMLElement>('[data-job-list]')) {
    Sortable.create(liste, {
      group: 'blocs',
      animation: 120,
      handle: '.poignee',
      onEnd: (evt: { item: Element; to: Element }) => {
        const item = evt.item as HTMLElement;
        const blocId = item.dataset.bloc;
        const dest = (evt.to as HTMLElement).dataset.jobList;
        const destEtape = (evt.to as HTMLElement).closest('[data-etape]')?.getAttribute('data-etape') ?? '';
        if (!blocId || !dest) return;
        const apres = (item.nextElementSibling as HTMLElement | null)?.dataset.bloc;
        appliquerAction({ type: 'deplacer', id: blocId, ou: { etape: destEtape, job: dest, apres } });
      },
    });
  }

  rendre();
  if (annonce) annonce.setAttribute('aria-live', 'polite');
}
