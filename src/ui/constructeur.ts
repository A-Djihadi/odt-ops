// Constructeur interactif côté navigateur (ADR-0008), fidèle à la maquette
// Relais : palette de blocs (avec « Ajouter un security gate »), schéma
// d'étapes empilées reliées par des flèches, composition repliable et code
// numéroté. L'ordre et le retrait passent par la sélection d'un job, jamais
// par une rangée de boutons « Retirer ». Aucun secret n'est demandé. Le DOM
// est construit avec createElement/textContent, jamais innerHTML.
import { constructeur, generer } from '../outils/constructeur-pipeline/constructeur.ts';
import { CATALOGUE, blocParId } from '../outils/constructeur-pipeline/catalogue.ts';
import { appliquer } from '../outils/constructeur-pipeline/appliquer.ts';
import type { Pipeline, BlocPose } from '../outils/constructeur-pipeline/modele.ts';
import { VERSIONS } from '../outils/constructeur-pipeline/versions.ts';

// Nom lisible d'un bloc remplaçant, pour les messages (« Semgrep »).
function nomRemplacant(id: string): string {
  const noms: Record<string, string> = { semgrep: 'Semgrep' };
  return noms[id] ?? blocParId(id)?.outil ?? blocParId(id)?.titre ?? id;
}

// --- Construction DOM sans innerHTML ---
type Enfant = Node | string;

function el(balise: string, attributs: Record<string, string> = {}, enfants: Enfant[] = []): HTMLElement {
  const n = document.createElement(balise);
  for (const [k, v] of Object.entries(attributs)) n.setAttribute(k, v);
  for (const e of enfants) n.append(typeof e === 'string' ? document.createTextNode(e) : e);
  return n;
}

// Une ligne de code : la clé YAML (préfixe « clé: ») est accentuée comme dans
// la maquette, le reste reste neutre ; les lignes vides sont conservées.
function elLigne(ligne: string): HTMLElement {
  const span = el('span');
  const cle = ligne.match(/^(\s*[A-Za-z_][\w-]*:)/);
  if (cle) {
    span.append(el('b', {}, [cle[1]]));
    span.append(document.createTextNode(ligne.slice(cle[1].length)));
  } else {
    span.append(document.createTextNode(ligne || ' '));
  }
  return span;
}

export function demarrerConstructeur(racine: HTMLElement, cible: string): void {
  const annonce = racine.querySelector<HTMLElement>('[data-annonce]');
  const dire = (message: string) => {
    if (annonce) annonce.textContent = message;
  };

  let modele: Pipeline = JSON.parse(JSON.stringify(constructeur.exemple)) as Pipeline;
  let annule: Pipeline | null = null;
  let selection: string | null = null;
  let fichierActif = 0;

  const palette = racine.querySelector<HTMLElement>('[data-palette]');
  const compositionEl = racine.querySelector<HTMLElement>('[data-composition]');
  const schemaEl = racine.querySelector<HTMLElement>('[data-schema]');
  const codeEl = racine.querySelector<HTMLElement>('[data-code]');
  const optionsEl = racine.querySelector<HTMLElement>('[data-options]');
  if (!palette || !compositionEl || !schemaEl || !codeEl) return;
  const composition = compositionEl;
  const schema = schemaEl;
  const code = codeEl;
  const paletteEl = palette;

  function jobParId(id: string) {
    return modele.etapes.flatMap((e) => e.jobs).find((j) => j.id === id);
  }

  function etapeSecurite(): string {
    return modele.etapes.find((e) => e.id === 'security')?.id ?? modele.etapes[0]?.id ?? '';
  }

  // --- Rendu ---

  function renduPalette(): void {
    const frag = document.createDocumentFragment();
    const barre = el('div', { class: 'bar' });
    barre.append(el('strong', {}, ['Blocs']));
    barre.append(el('button', { type: 'button', disabled: '' }, ['Annuler']));
    frag.append(barre);

    // Contrôles : les gates dans une invite repliable « Ajouter un security gate ».
    frag.append(el('small', {}, ['Contrôles']));
    const gates = el('details', { class: 'gate' });
    gates.append(el('summary', { class: 'cta' }, ['Ajouter un contrôle de sécurité']));
    for (const b of CATALOGUE.filter((x) => x.genre === 'gate')) {
      const inutileIci = b.technos && !b.technos.includes(cible);
      const attributs: Record<string, string> = { type: 'button', 'data-action': 'ajouter', 'data-id': b.id };
      if (inutileIci) {
        attributs.disabled = '';
        attributs.title = b.remplace ? `CodeQL exige GitHub Actions. Choisis ${nomRemplacant(b.remplace)} pour cette plateforme.` : 'Ce bloc n’est pas disponible pour cette plateforme.';
      }
      gates.append(el('button', attributs, [b.outil ?? b.titre]));
    }
    frag.append(gates);

    // Blocs « step » groupés par famille (Projet, Livraison).
    for (const fam of ['Projet', 'Livraison']) {
      frag.append(el('small', {}, [fam]));
      for (const b of CATALOGUE.filter((x) => x.famille === fam && x.genre === 'step')) {
        frag.append(el('button', { type: 'button', 'data-action': 'ajouter', 'data-id': b.id }, [b.titre]));
      }
    }
    paletteEl.replaceChildren(frag);
  }

  function renduSchema(): void {
    const g = constructeur.graphe(modele);
    const nbJobs = g.noeuds.length;
    const frag = document.createDocumentFragment();
    const barre = el('div', { class: 'bar' });
    barre.append(el('strong', {}, ['Schéma']));
    barre.append(el('small', {}, [`${modele.etapes.length} étapes · ${nbJobs} jobs`]));
    frag.append(barre);

    const conteneur = el('div', { class: 'graph' });
    for (let i = 0; i < g.groupes.length; i++) {
      const gr = g.groupes[i];
      const noeuds = g.noeuds.filter((n) => n.groupe === gr.id);
      const libelle = `${gr.titre}${noeuds.length > 1 ? ` · ${noeuds.length} jobs en parallèle` : ''}`;
      const stage = el('div', { class: 'stage', id: `s${i}` }, []);
      if (i > 0) stage.append(el('span', { 'aria-hidden': 'true' }, ['↓ ']));
      stage.append(document.createTextNode(libelle));
      conteneur.append(stage);
      const jobs = el('div', { class: 'jobs', role: 'group', 'aria-label': gr.titre });
      for (const n of noeuds) {
        const b = el('button', {
          type: 'button',
          class: `node${n.genre === 'gate' ? ' gate' : ''}`,
          'data-action': 'selectionner-job',
          'data-id': n.id,
          'aria-pressed': String(selection === n.id),
        });
        b.append(el('strong', {}, [n.titre]));
        b.append(el('small', {}, [n.detail ?? '']));
        jobs.append(b);
      }
      conteneur.append(jobs);
    }
    frag.append(conteneur);
    const lecture = el('details', { class: 'dependances' });
    lecture.append(el('summary', {}, ['Lire les dépendances']));
    lecture.append(
      document.createTextNode(
        'Les jobs d’une même étape peuvent tourner en parallèle. L’étape suivante attend que tous ces jobs réussissent.',
      ),
    );
    frag.append(lecture);
    schema.replaceChildren(frag);
  }

  function renduComposition(): void {
    const details = el('details', { class: 'composition' });
    details.append(el('summary', {}, [`Composition · ${modele.etapes.length} étapes`]));
    const steps = el('div', { class: 'steps' });
    for (const e of modele.etapes) {
      const rangee = el('div', { class: 'step' });
      rangee.append(el('span', {}, [e.titre]));
      for (const j of e.jobs) {
        rangee.append(
          el('button', {
            type: 'button',
            'data-action': 'selectionner-job',
            'data-id': j.id,
            'aria-pressed': String(selection === j.id),
          }, [j.titre]),
        );
      }
      steps.append(rangee);
    }
    details.append(steps);
    details.append(renduBarreActions());
    composition.replaceChildren(details);
  }

  function renduBarreActions(): HTMLElement {
    const barre = el('div', { class: 'ordre-actions' });
    const job = selection ? jobParId(selection) : undefined;
    if (!job) {
      barre.append(el('p', {}, ['Choisis un job dans le schéma ou la liste. Tu pourras le déplacer ou le retirer.']));
      return barre;
    }
    barre.append(el('p', {}, [`Job : ${job.titre}`]));
    barre.append(el('button', { type: 'button', 'data-action': 'options-job', 'data-id': job.id }, ['Options']));
    barre.append(el('button', { type: 'button', 'data-action': 'monter', 'data-id': job.id }, ['Monter']));
    barre.append(el('button', { type: 'button', 'data-action': 'descendre', 'data-id': job.id }, ['Descendre']));
    barre.append(el('button', { type: 'button', 'data-action': 'retirer-job', 'data-id': job.id }, ['Retirer']));
    return barre;
  }

  function renduCode(): void {
    const r = generer(modele, cible);
    const sortiesCode = r.ok ? (r.sorties.filter((s) => s.type === 'code') as { titre: string; texte: string; fichier?: string }[]) : [];
    const actif = Math.min(fichierActif, sortiesCode.length - 1);
    fichierActif = actif;
    const courant = sortiesCode[actif];
    const frag = document.createDocumentFragment();

    // Deux fichiers (shared library) : un onglet par fichier, même motif que .tabs.
    if (sortiesCode.length > 1) {
      const onglets = el('div', { class: 'tabs', 'data-fichiers': '' });
      sortiesCode.forEach((s, i) => {
        const attributs: Record<string, string> = { type: 'button', 'data-action': 'choisir-fichier', 'data-fichier': String(i) };
        if (i === actif) attributs['aria-current'] = 'page';
        onglets.append(el('button', attributs, [s.fichier ?? s.titre]));
      });
      frag.append(onglets);
    }

    const barre = el('div', { class: 'bar' });
    barre.append(el('strong', {}, [courant?.fichier ?? '']));
    const copier = el('button', { type: 'button', 'data-action': 'copier' });
    copier.append(el('span', { 'aria-live': 'polite' }, ['Copier']));
    barre.append(copier);
    const lien = el('a', { download: courant?.fichier ?? 'ci.yml', 'data-action': 'telecharger', href: '#' }, ['Télécharger']);
    barre.append(lien);
    frag.append(barre);

    const pre = el('pre', { tabindex: '0', 'aria-label': 'Code généré' });
    const codeEl = el('code', {});
    for (const ligne of (courant?.texte ?? '').split('\n')) codeEl.append(elLigne(ligne));
    pre.append(codeEl);
    frag.append(pre);

    // Plugins Jenkins nécessaires, listés sous le code (ticket 11).
    if (cible === 'jenkins' || cible === 'jenkins-shared-library') {
      const plugins = Object.entries(VERSIONS.plugins).map(([nom, version]) => `${nom} ${version}`);
      frag.append(el('p', {}, [`Plugins Jenkins requis : ${plugins.join(', ')}.`]));
    }

    frag.append(
      el('p', {}, [`Avant de lancer le pipeline, vérifie le registre de l’image et l’environnement de déploiement. Configure tes secrets (jetons, KUBECONFIG) sur ta plateforme CI. Versions au ${VERSIONS.releve}.`]),
    );
    code.replaceChildren(frag);
  }

  // Texte du fichier de code actif (le panneau peut porter plusieurs fichiers).
  function texteFichierActif(): string {
    const r = generer(modele, cible);
    const sortiesCode = r.ok ? (r.sorties.filter((s) => s.type === 'code') as { texte: string }[]) : [];
    return sortiesCode[Math.min(fichierActif, sortiesCode.length - 1)]?.texte ?? '';
  }

  function rendre(): void {
    renduPalette();
    renduSchema();
    renduComposition();
    renduCode();
  }

  // --- Actions (bouton, clavier : même Action) ---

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
        return 'Job retiré.';
      case 'deplacer':
        return 'Job déplacé.';
      case 'regler':
        return 'Options appliquées.';
    }
  }

  function selectionnerJob(id: string): void {
    const elementActif = document.activeElement as HTMLElement | null;
    const etaitDansSchema = !!elementActif?.closest('[data-schema] .node');
    selection = id;
    const job = jobParId(id);
    if (job && job.blocs[0]) montrerOptions(job.blocs[0].id);
    else montrerOptions('');
    renduSchema();
    renduComposition();
    // Le rendu reconstruit les nœuds : rendre le focus au nœud sélectionné
    // pour conserver la navigation au clavier (WCAG 2.4.3 / 2.4.7).
    if (etaitDansSchema) {
      schema.querySelector<HTMLElement>(`.node[data-id="${id}"]`)?.focus();
    }
  }

  function monterDescendre(id: string, sens: -1 | 1): void {
    const etape = modele.etapes.find((e) => e.jobs.some((j) => j.id === id));
    if (!etape) return;
    const index = etape.jobs.findIndex((j) => j.id === id);
    const cible = index + sens;
    if (cible < 0 || cible >= etape.jobs.length) return;
    annule = JSON.parse(JSON.stringify(modele)) as Pipeline;
    [etape.jobs[index], etape.jobs[cible]] = [etape.jobs[cible], etape.jobs[index]];
    rendre();
    dire('Job déplacé.');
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
      optionsEl.replaceChildren(el('p', {}, ['Aucune option pour ce job.']));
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
      case 'ajouter': {
        const bloc = blocParId(id);
        const ou = bloc?.genre === 'gate'
          ? { etape: etapeSecurite() }
          : { etape: modele.etapes[0]?.id ?? '', job: modele.etapes[0]?.jobs[0]?.id ?? '' };
        appliquerAction({ type: 'ajouter', bloc: id, ou });
        break;
      }
      case 'selectionner-job':
        selectionnerJob(id);
        break;
      case 'options-job':
        selectionnerJob(id);
        break;
      case 'monter':
        monterDescendre(id, -1);
        break;
      case 'descendre':
        monterDescendre(id, 1);
        break;
      case 'retirer-job':
        selection = null;
        appliquerAction({ type: 'retirer', id });
        break;
      case 'annuler-options':
        if (annule) {
          modele = JSON.parse(JSON.stringify(annule)) as Pipeline;
          rendre();
          dire('Modifications annulées.');
        }
        montrerOptions('');
        break;
      case 'choisir-fichier':
        fichierActif = Number(bouton.dataset.fichier ?? 0);
        renduCode();
        break;
      case 'copier': {
        const texte = texteFichierActif();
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
        const texte = texteFichierActif();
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

  // Sélecteur de techno : navigue vers l'autre page du constructeur. Les
  // destinations sont des littéraux fixes (aucune valeur du DOM n'atteint
  // location.href).
  const select = racine.querySelector<HTMLSelectElement>('.top select');
  if (select) {
    select.addEventListener('change', () => {
      if (select.value === 'github') window.location.href = '/github-actions/';
      else if (select.value === 'gitlab') window.location.href = '/gitlab-ci/';
      else if (select.value === 'azure') window.location.href = '/azure-pipelines/';
      else if (select.value === 'jenkins') window.location.href = '/jenkins/';
      else if (select.value === 'jenkins-shared-library') window.location.href = '/jenkins-shared-library/';
    });
  }

  // Onglets : l'état actif (aria-current + trait) suit la cible du lien, avec
  // Schéma par défaut quand l'URL n'a pas de fragment.
  function synchroniserOnglets(): void {
    const cible = window.location.hash || '#schema';
    for (const lien of racine.querySelectorAll<HTMLAnchorElement>('.tabs a')) {
      if (lien.getAttribute('href') === cible) lien.setAttribute('aria-current', 'page');
      else lien.removeAttribute('aria-current');
    }
  }
  synchroniserOnglets();
  window.addEventListener('hashchange', synchroniserOnglets);

  rendre();
  if (annonce) annonce.setAttribute('aria-live', 'polite');
}
