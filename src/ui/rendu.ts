// Rendu partagé des sorties et alertes du contrat Resultat. Produit un arbre
// de nœuds neutre ; deux sérialiseurs l'affichent : `nœudVersHtml` (build,
// HTML statique sans JavaScript) et `nœudVersDom` (navigateur, sans innerHTML).
// Tout texte est échappé : un outil n'écrit jamais de HTML (ADR-0011).
import type { Alerte, Resultat, Sortie } from '../lib/types.ts';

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
  attention: 'Attention',
  danger: 'Danger',
};
const NIVEAU_CLASSE: Record<Alerte['niveau'], string> = {
  info: '',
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
    case 'diagnostics':
      return [
        h('section', {}, [
          h('h2', {}, [s.titre]),
          ...s.diagnostics.map((d) => {
            const classe = `diagnostic${NIVEAU_CLASSE[d.niveau] ? ` ${NIVEAU_CLASSE[d.niveau]}` : ''}`;
            const enfants: (Nœud | string)[] = [
              h('strong', {}, [d.titre]),
              h('b', {}, [d.statut]),
            ];
            if (d.chemin) enfants.push(h('code', {}, [d.chemin]));
            enfants.push(d.message);
            return h('div', { class: classe }, enfants);
          }),
        ]),
      ];
    case 'segments':
      return [
        h('section', {}, [
          h('h2', {}, [s.titre]),
          h(
            'div',
            { class: 'segments' },
            s.segments.map((seg) => {
              const marque: Record<string, Nœud> = {
                ajout: h('ins', {}, [`+ ${seg.texte}`]),
                retrait: h('del', {}, [`− ${seg.texte}`]),
                trouve: h('mark', {}, [seg.texte]),
              };
              return h('code', {}, seg.marque ? [marque[seg.marque]] : [seg.texte]);
            }),
          ),
        ]),
      ];
    case 'graphe':
      // Rendu dans la page par la brique graphe (tickets 5 et suivants).
      return [h('div', { class: 'notice', 'data-graphe': s.titre }, ['Le schéma ne s’affiche pas ici.'])];
  }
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
  const alertes = r.alertes.slice(0, MAX_ALERTES).map(alerteVersNœud);
  if (r.alertes.length > MAX_ALERTES) {
    alertes.push(h('div', { class: 'notice' }, [`… et ${r.alertes.length - MAX_ALERTES} autres alertes`]));
  }
  const sorties = r.sorties.flatMap(sortieVersNœuds);
  return [...alertes, ...sorties];
}
