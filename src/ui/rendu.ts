// Rendu partagé des sorties et alertes du contrat Resultat. Produit un arbre
// de nœuds neutre ; deux sérialiseurs l'affichent : `nœudVersHtml` (build,
// HTML statique sans JavaScript) et `nœudVersDom` (navigateur, sans innerHTML).
// Tout texte est échappé : un outil n'écrit jamais de HTML (ADR-0011).
import type { Alerte, Resultat, SectionInfra, Sortie, VueDiff } from '../lib/types.ts';

export interface Nœud {
  b: string;
  a?: Record<string, string>;
  e: (Nœud | string)[];
}

export const h = (b: string, a: Record<string, string> | undefined, e: (Nœud | string)[] = []): Nœud => ({
  b,
  a,
  e,
});

export function échapper(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function nœudVersHtml(n: Nœud | string): string {
  if (typeof n === 'string') return échapper(n);
  const attributs = Object.entries(n.a ?? {})
    .map(([k, v]) => ` ${k}="${échapper(v)}"`)
    .join('');
  const enfants = n.e.map(nœudVersHtml).join('');
  return `<${n.b}${attributs}>${enfants}</${n.b}>`;
}

const NIVEAU_LIBELLE: Record<Alerte['niveau'], string> = {
  info: 'Info',
  succes: 'Correct',
  attention: 'Attention',
  danger: 'Danger',
};
const NIVEAU_CLASSE: Record<Alerte['niveau'], string> = {
  info: '',
  succes: 'success',
  attention: 'warning',
  danger: 'danger',
};

export function alerteVersNœud(a: Alerte): Nœud {
  const classe = `notice${NIVEAU_CLASSE[a.niveau] ? ` ${NIVEAU_CLASSE[a.niveau]}` : ''}`;
  return h('div', { class: classe, role: a.niveau === 'danger' ? 'alert' : 'status' }, [
    h('strong', {}, [a.titre ?? NIVEAU_LIBELLE[a.niveau]]),
    a.message,
  ]);
}

function boutonCopier(libelle = 'Copier'): Nœud {
  return h('button', { type: 'button', 'data-copy': '', 'data-label': libelle }, [
    h('span', { 'aria-live': 'polite' }, [libelle]),
  ]);
}

export function sortieVersNœuds(s: Sortie): Nœud[] {
  switch (s.type) {
    case 'phrase':
      return [
        h('div', { class: 'result' }, [
          h('small', {}, [s.titre]),
          h('h2', {}, [s.texte]),
          boutonCopier('Copier la phrase'),
        ]),
      ];
    case 'tableau':
      return [
        h('section', {}, [
          h('h2', {}, [s.titre]),
          ...s.lignes.map((ligne) => {
            // Premier élément en code, dernier en samp (aligné à droite),
            // le reste en texte — conformément à la maquette cron.
            const cellules: (Nœud | string)[] = ligne.map((cellule, i) => {
              if (i === 0 && ligne.length > 2) return h('code', {}, [cellule]);
              if (i === ligne.length - 1) return h('samp', {}, [cellule]);
              return cellule;
            });
            return h('div', { class: 'row' }, cellules);
          }),
        ]),
      ];
    case 'code':
      if (s.boite) {
        // Boîte de conversion (validateur) : barre de titre + Copier, puis le
        // code numéroté — la marge des numéros porte aria-hidden, donc la copie
        // ne prend que le code.
        const numeros = s.texte.split('\n').map((_, i) => String(i + 1)).join('\n');
        return [
          h('div', { class: 'box' }, [
            h('div', { class: 'bar' }, [h('strong', {}, [s.titre]), boutonCopier('Copier')]),
            h('div', { class: 'code' }, [
              h('pre', { class: 'marge', 'aria-hidden': 'true' }, [h('code', {}, [numeros])]),
              h('pre', { tabindex: '0', 'aria-label': `Code ${s.langage}` }, [h('code', {}, [s.texte])]),
            ]),
          ]),
        ];
      }
      return [
        h('section', {}, [
          h('h2', {}, [s.titre]),
          h('pre', {}, [h('code', {}, [s.texte])]),
          boutonCopier('Copier'),
        ]),
      ];
    case 'diagnostics': {
      // Boîte de rapport (validateur Kubernetes) : barre « 3 documents » et
      // résumé, une ligne par diagnostic, puis la ligne en erreur à déplier.
      const lignes = s.diagnostics.map((d) => {
        const classe = `diagnostic${NIVEAU_CLASSE[d.niveau] ? ` ${NIVEAU_CLASSE[d.niveau]}` : ''}`;
        const enfants: (Nœud | string)[] = [h('strong', {}, [d.titre]), h('b', {}, [d.statut])];
        if (d.chemin) enfants.push(h('code', {}, [d.chemin]));
        if (d.message) enfants.push(h('span', {}, [d.message]));
        return h('div', { class: classe }, enfants);
      });
      const bar: (Nœud | string)[] = [h('strong', {}, [s.titre])];
      if (s.resume) bar.push(h('small', {}, [s.resume]));
      bar.push(boutonCopier('Copier le rapport'));
      const nœuds: Nœud[] = [h('div', { class: 'box rapport', 'data-rapport': '' }, [h('div', { class: 'bar' }, bar), ...lignes])];
      if (s.extrait) {
        const corps = s.extrait.lignes
          ? h('pre', { tabindex: '0', 'aria-label': 'Lignes autour de l’erreur' }, [
              h(
                'code',
                {},
                s.extrait.lignes.flatMap((l, i) => [
                  ...(i ? ['\n'] : []),
                  h('span', l.erreur ? { class: 'danger' } : {}, [`${String(l.numero).padStart(3, ' ')}  ${l.texte}`]),
                ]),
              ),
            ])
          : h('p', {}, [s.extrait.masque ?? '']);
        nœuds.push(h('details', { class: 'faq extrait' }, [h('summary', {}, ['Voir la ligne en erreur']), corps]));
      }
      return nœuds;
    }
    case 'segments':
      return [
        h('section', {}, [
          h('h2', {}, [s.titre]),
          h(
            'div',
            { class: 'segments' },
            s.segments.map((seg) => {
              // Le signe reste hors de la rature : seule la valeur est barrée
              // ou soulignée (lisible sans la couleur).
              const marque: Record<string, (Nœud | string)[]> = {
                ajout: ['+ ', h('ins', {}, [seg.texte])],
                retrait: ['− ', h('del', {}, [seg.texte])],
                trouve: [h('mark', {}, [seg.texte])],
              };
              return h('code', {}, seg.marque ? marque[seg.marque] : [seg.texte]);
            }),
          ),
        ]),
      ];
    case 'differences':
      return differencesVersNœuds(s);
    case 'infra':
      return infraVersNœuds(s);
    case 'graphe':
      // Rendu dans la page par la brique graphe (tickets 5 et suivants).
      return [h('div', { class: 'notice', 'data-graphe': s.titre }, ['Le schéma ne s’affiche pas ici.'])];
  }
}

const VUES: { vue: VueDiff; libelle: string }[] = [
  { vue: 'chemin', libelle: 'Par chemin' },
  { vue: 'ligne', libelle: 'Par ligne' },
  { vue: 'mot', libelle: 'Par mot' },
];

// Valeur d'un côté : signe hors de la rature, valeur seule dans del ou ins.
// Une clé absente de ce côté s'écrit « absente », sans signe.
function valeurDiff(valeur: string | undefined, signe: '−' | '+'): Nœud {
  if (valeur === undefined) return h('code', { class: 'absent' }, ['absente']);
  return h('code', { class: 'valeur' }, [`${signe} `, h(signe === '+' ? 'ins' : 'del', {}, [valeur])]);
}

function rienANoter(texte: string): Nœud {
  return h('p', { class: 'muted' }, [texte]);
}

function differencesVersNœuds(s: Extract<Sortie, { type: 'differences' }>): Nœud[] {
  const vues = VUES.filter((v) => v.vue !== 'chemin' || s.chemins);
  const largeur = String(Math.max(1, ...s.lignes.map((l) => l.numero), ...s.mots.map((l) => l.numero))).length;
  const numero = (n: number) => String(n).padStart(largeur);
  const suite = s.masquees
    ? [h('p', { class: 'notice' }, [`Affichage limité : ${s.masquees} lignes modifiées de plus ne sont pas montrées.`])]
    : [];

  const panneau = (vue: VueDiff, enfants: Nœud[]): Nœud => {
    const a: Record<string, string> = { 'data-panneau': vue };
    if (vue !== s.vue) a.hidden = '';
    return h('div', a, enfants);
  };

  const panneaux: Nœud[] = [];
  if (s.chemins) {
    panneaux.push(
      panneau('chemin', [
        ...(s.chemins.length === 0
          ? [rienANoter('Aucun chemin ne change.')]
          : s.chemins.map((g) =>
              h('div', { class: 'box' }, [
                h('div', { class: 'bar' }, [h('strong', {}, [g.titre]), h('small', {}, [g.detail])]),
                ...(g.etat
                  ? [h('p', { class: 'pad' }, [g.etat === 'ajoute' ? 'Présent seulement dans Après.' : 'Présent seulement dans Avant.'])]
                  : g.changements.map((c) =>
                      h('div', { class: 'change' }, [
                        h('code', {}, [c.chemin]),
                        valeurDiff(c.avant, '−'),
                        h('span', { 'aria-hidden': 'true' }, ['→']),
                        valeurDiff(c.apres, '+'),
                      ]),
                    )),
              ]),
            )),
        ...(s.cheminsMasques
          ? [h('p', { class: 'notice' }, [`Affichage limité : ${s.cheminsMasques} changements de plus ne sont pas montrés.`])]
          : []),
      ]),
    );
  }
  panneaux.push(
    panneau('ligne', [
      s.lignes.length === 0
        ? rienANoter('Aucune ligne ne change.')
        : h(
            'div',
            { class: 'segments' },
            s.lignes.map((l) =>
              h('code', {}, [`${l.signe} ${numero(l.numero)}   `, h(l.signe === '+' ? 'ins' : 'del', {}, [l.texte])]),
            ),
          ),
      ...suite,
    ]),
  );
  panneaux.push(
    panneau('mot', [
      s.mots.length === 0
        ? rienANoter('Aucun mot ne change.')
        : h(
            'div',
            { class: 'segments' },
            s.mots.map((l) => {
              const enfants: (Nœud | string)[] = [`${l.signe ? `${l.signe} ` : ''}${numero(l.numero)}   `];
              let precedentMarque = false;
              for (const m of l.morceaux) {
                if (!m.marque) {
                  enfants.push(m.texte);
                  precedentMarque = false;
                  continue;
                }
                const signe = m.marque === 'ajout' ? '+' : '−';
                // Ligne entière retirée ou ajoutée : son signe est déjà en tête.
                if (!l.signe) enfants.push(`${precedentMarque ? ' ' : ''}${signe} `);
                enfants.push(h(m.marque === 'ajout' ? 'ins' : 'del', {}, [m.texte]));
                precedentMarque = true;
              }
              return h('code', {}, enfants);
            }),
          ),
      ...suite,
    ]),
  );

  return [
    h('div', { class: 'differences', 'data-differences': '' }, [
      h('div', { class: 'actions', role: 'group', 'aria-label': 'Vue des différences' }, [
        ...vues.map((v) =>
          h('button', { type: 'button', 'aria-pressed': String(v.vue === s.vue), 'data-vue': v.vue }, [v.libelle]),
        ),
        boutonCopier('Copier'),
      ]),
      ...panneaux,
    ]),
  ];
}

// Visualiseur d'infra : une section par application, chaque dépendance sous
// les pods, une ligne par lien. Le lien cassé se lit sans la couleur (mot
// « absent », bordure en pointillé). Les exports viennent du même graphe.
function sectionInfraVersNœud(sec: SectionInfra, niveau: 'h2' | 'h3', source: string): Nœud {
  const enfants: Nœud[] = [h(niveau, {}, [sec.titre])];
  for (const e of sec.etapes) {
    if ('lien' in e) {
      if (e.casse) enfants.push(h('div', { class: 'broken' }, [e.lien]));
      else if (e.lien) enfants.push(h('div', { class: 'edge' }, [e.lien]));
      continue;
    }
    const noeuds = e.noeuds.map((n) =>
      h('div', { class: n.absent ? 'node missing' : 'node' }, [h('strong', {}, [n.titre]), ...(n.detail ? [h('small', {}, [n.detail])] : [])]),
    );
    enfants.push(noeuds.length > 1 ? h('div', { class: 'split nodes' }, noeuds) : noeuds[0]);
  }
  if (sec.deps.length) {
    enfants.push(
      h(
        'ul',
        { class: 'deps', 'aria-label': source },
        sec.deps.map((d) =>
          h('li', d.casse ? { class: 'missing' } : {}, [
            h('code', {}, [d.moyen]),
            h('span', {}, [`${d.type} `, h('b', {}, [d.nom])]),
            h('strong', {}, [d.etat]),
          ]),
        ),
      ),
    );
  }
  return h('section', {}, enfants);
}

function infraVersNœuds(s: Extract<Sortie, { type: 'infra' }>): Nœud[] {
  const compose = s.detail.startsWith('Compose');
  const source = compose ? 'Dépendances du service' : 'Dépendances des pods';
  const corps: Nœud[] = [h('div', { class: 'bar' }, [h('strong', {}, [s.titre]), h('small', {}, [s.detail])])];
  if (s.avis.length) corps.push(h('div', { class: 'pad avis' }, s.avis.map(alerteVersNœud)));
  for (const g of s.groupes) {
    const enfants: Nœud[] = [];
    if (g.titre) enfants.push(h('h2', { class: 'groupe' }, [g.titre]));
    if (g.sections.length) {
      enfants.push(h('div', { class: 'routes map' }, g.sections.map((sec) => sectionInfraVersNœud(sec, g.titre ? 'h3' : 'h2', source))));
    }
    for (const n of g.notes) enfants.push(h('div', { class: 'notice' }, [h('strong', {}, [n.titre]), n.message]));
    corps.push(h('div', { class: 'groupe-infra' }, enfants));
  }
  if (s.exports) {
    corps.push(
      h('div', { class: 'bar exporter' }, [
        h('strong', {}, ['Exporter']),
        h('button', { type: 'button', 'data-export': 'svg', 'aria-label': 'Télécharger le SVG' }, ['SVG']),
        h('button', { type: 'button', 'data-export': 'png', 'aria-label': 'Télécharger le PNG' }, ['PNG']),
        h('button', { type: 'button', 'data-export': 'mermaid', 'data-label': 'Mermaid', 'aria-label': 'Copier le texte Mermaid' }, [
          h('span', { 'aria-live': 'polite' }, ['Mermaid']),
        ]),
      ]),
      h('pre', { hidden: '', 'data-source': 'svg' }, [s.exports.svg]),
      h('pre', { hidden: '', 'data-source': 'mermaid' }, [s.exports.mermaid]),
    );
  } else if (s.sansExport) {
    corps.push(h('p', { class: 'pad muted' }, [s.sansExport]));
  }
  corps.push(
    h('details', { class: 'faq' }, [
      h('summary', {}, ['Lire les dépendances']),
      h('ul', { class: 'lecture' }, s.lecture.map((l) => h('li', {}, [l]))),
    ]),
  );
  return [h('div', { class: 'box infra', 'data-infra': '' }, corps)];
}

export function resultatVersNœuds(r: Resultat): Nœud[] {
  if (!r.ok) {
    // Une erreur avec position affiche « Ligne X, colonne Y » ; sinon le titre
    // (ou « Erreur »). La position vient du fichier entier, à partir de 1.
    const libelle = r.erreur.ligne
      ? `Ligne ${r.erreur.ligne}, colonne ${r.erreur.colonne ?? 1}`
      : (r.erreur.titre ?? 'Erreur');
    return [
      h('div', { class: 'notice danger', role: 'alert' }, [
        h('strong', {}, [libelle]),
        r.erreur.message,
      ]),
    ];
  }
  const MAX_ALERTES = 20;
  // Une alerte rattachée à un champ s'affiche sous ce champ (client.ts).
  const visibles = r.alertes.filter((a) => !a.champ);
  const alertes = visibles.slice(0, MAX_ALERTES).map(alerteVersNœud);
  if (visibles.length > MAX_ALERTES) {
    alertes.push(h('div', { class: 'notice' }, [`… et ${visibles.length - MAX_ALERTES} autres alertes`]));
  }
  const sorties = r.sorties.flatMap(sortieVersNœuds);
  return [...alertes, ...sorties];
}
