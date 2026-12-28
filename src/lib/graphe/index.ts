// Brique graphe (ADR-0007) : dispose les nœuds avec dagre et produit un SVG
// autonome (attributs de présentation uniquement) et un texte Mermaid.
// Tout texte est échappé. Au-delà de 300 nœuds dessinés (les nœuds « absents »
// ne comptent pas), la disposition est refusée.
//
// Le SVG dessine des flèches, le libellé de chaque lien, les groupes et un
// lien cassé lisible sans la couleur (pointillé et mot « cassé »). Une cible
// manquante devient un nœud « absent ». Deux liens entre les mêmes nœuds
// restent distincts (graphe multiple, une arête nommée par lien).
import { Graph, layout } from '@dagrejs/dagre';
import type { Graphe, Noeud, Lien } from '../types.ts';
import { claires, police } from './couleurs.ts';

export const MAX_NŒUDS = 300;

export interface NoeudDispose {
  id: string;
  titre: string;
  detail?: string;
  genre: string;
  groupe?: string;
  alerte?: string;
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
}

export interface LienDispose {
  de: string;
  vers: string;
  libelle?: string;
  etat?: 'ok' | 'casse';
  points: { x: number; y: number }[];
  /** Position du libellé, si le lien en a un. */
  etiquette?: { x: number; y: number; largeur: number };
}

export interface GroupeDispose {
  id: string;
  titre: string;
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
  /** Centre du titre, placé par dagre comme un nœud du groupe. */
  titreX: number;
  titreY: number;
}

export interface GrapheDispose {
  noeuds: NoeudDispose[];
  liens: LienDispose[];
  groupes: GroupeDispose[];
  largeur: number;
  hauteur: number;
}

const LARGEUR_CARACTERE = 7;
const LARGEUR_PETIT = 6.5;
const HAUTEUR_LIGNE = 18;
const REMPLISSAGE = 16;
export const PREFIXE_CASSE = 'cassé : ';

function mesurer(noeud: Noeud): { largeur: number; hauteur: number } {
  const lignes = [noeud.titre, noeud.detail ?? ''];
  const largeur = Math.max(...lignes.map((l) => l.length)) * LARGEUR_CARACTERE + REMPLISSAGE * 2;
  const hauteur = (noeud.detail ? HAUTEUR_LIGNE * 2 : HAUTEUR_LIGNE) + REMPLISSAGE;
  return { largeur: Math.max(largeur, 64), hauteur };
}

const texteLien = (l: Lien) => (l.etat === 'casse' ? `${PREFIXE_CASSE}${l.libelle ?? ''}`.trim() : (l.libelle ?? ''));

// Ajoute un nœud « absent » pour chaque extrémité de lien inconnue.
export function completer(g: Graphe): Graphe {
  const ids = new Set(g.noeuds.map((n) => n.id));
  const absents: Noeud[] = [];
  for (const l of g.liens) {
    for (const id of [l.de, l.vers]) {
      if (!ids.has(id)) {
        ids.add(id);
        absents.push({ id, titre: id, detail: 'absent', genre: 'absent' });
      }
    }
  }
  return absents.length ? { ...g, noeuds: [...g.noeuds, ...absents] } : g;
}

export function disposer(entree: Graphe): GrapheDispose {
  const g = completer(entree);
  if (g.noeuds.filter((n) => n.genre !== 'absent').length > MAX_NŒUDS) {
    throw new Error('Le schéma dépasse la limite de 300 nœuds. Réduis le nombre de nœuds.');
  }
  const graphe = new Graph({ multigraph: true, compound: true });
  graphe.setGraph({ rankdir: g.sens, nodesep: 30, ranksep: 60, marginx: 12, marginy: 12 });
  graphe.setDefaultEdgeLabel(() => ({}));

  const groupes = (g.groupes ?? []).filter((gr) => g.noeuds.some((n) => n.groupe === gr.id));
  const idTitre = (id: string) => `\u0000titre\u0000${id}`;
  for (const gr of groupes) {
    graphe.setNode(gr.id, {});
    // Le titre est un nœud du groupe : dagre lui garde sa place, sans chevauchement.
    graphe.setNode(idTitre(gr.id), { width: gr.titre.length * LARGEUR_CARACTERE + REMPLISSAGE, height: HAUTEUR_LIGNE });
    graphe.setParent(idTitre(gr.id), gr.id);
  }
  for (const noeud of g.noeuds) {
    const m = mesurer(noeud);
    graphe.setNode(noeud.id, { width: m.largeur, height: m.hauteur });
    if (noeud.groupe && groupes.some((gr) => gr.id === noeud.groupe)) graphe.setParent(noeud.id, noeud.groupe);
  }
  g.liens.forEach((l, i) => {
    const t = texteLien(l);
    const etiquette = t ? { width: t.length * LARGEUR_PETIT + 8, height: 16, labelpos: 'c' } : {};
    graphe.setEdge(l.de, l.vers, etiquette, `e${i}`);
  });

  layout(graphe);

  const noeuds: NoeudDispose[] = g.noeuds.map((n) => {
    const pos = graphe.node(n.id) as { x: number; y: number; width: number; height: number };
    return { ...n, x: pos.x, y: pos.y, largeur: pos.width, hauteur: pos.height };
  });
  const liens: LienDispose[] = g.liens.map((l, i) => {
    const e = graphe.edge({ v: l.de, w: l.vers, name: `e${i}` }) as
      | { points?: { x: number; y: number }[]; x?: number; y?: number; width?: number }
      | undefined;
    const points = [...(e?.points ?? [])];
    const t = texteLien(l);
    const etiquette = t && e?.x !== undefined && e?.y !== undefined ? { x: e.x, y: e.y, largeur: e.width ?? 0 } : undefined;
    return { de: l.de, vers: l.vers, libelle: l.libelle, etat: l.etat, points, ...(etiquette ? { etiquette } : {}) };
  });
  const groupesDisposes: GroupeDispose[] = groupes.map((gr) => {
    const pos = graphe.node(gr.id) as { x: number; y: number; width: number; height: number };
    const t = graphe.node(idTitre(gr.id)) as { x: number; y: number };
    return { id: gr.id, titre: gr.titre, x: pos.x, y: pos.y, largeur: pos.width, hauteur: pos.height, titreX: t.x, titreY: t.y };
  });

  return {
    noeuds,
    liens,
    groupes: groupesDisposes,
    largeur: Math.ceil(graphe.graph().width ?? 0),
    hauteur: Math.ceil(graphe.graph().height ?? 0),
  };
}

function échapper(s: string): string {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

const arrondi = (n: number) => Math.round(n * 10) / 10;

export function versSvg(d: GrapheDispose): string {
  const r = 6;
  const lignes: string[] = [];
  lignes.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${d.largeur}" height="${d.hauteur}" viewBox="0 0 ${d.largeur} ${d.hauteur}" class="graphe" role="img" font-family="${échapper(police)}">`,
  );
  // Deux pointes de flèche : normale et cassée.
  lignes.push(
    '<defs>',
    `<marker id="fleche" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="${claires.muted}"/></marker>`,
    `<marker id="fleche-cassee" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="${claires.danger}"/></marker>`,
    '</defs>',
  );
  lignes.push(`<rect x="0" y="0" width="${d.largeur}" height="${d.hauteur}" fill="${claires.bg}"/>`);
  for (const gr of d.groupes) {
    const x = arrondi(gr.x - gr.largeur / 2);
    const y = arrondi(gr.y - gr.hauteur / 2);
    lignes.push(
      `<g class="groupe"><rect x="${x}" y="${y}" width="${arrondi(gr.largeur)}" height="${arrondi(gr.hauteur)}" rx="${r}" fill="none" stroke="${claires.line}" stroke-width="1"/>`,
      `<text x="${arrondi(gr.titreX)}" y="${arrondi(gr.titreY + 5)}" text-anchor="middle" fill="${claires.muted}" font-size="14" font-weight="700">${échapper(gr.titre)}</text></g>`,
    );
  }
  for (const lien of d.liens) {
    const p = lien.points;
    if (p.length < 2) continue;
    const casse = lien.etat === 'casse';
    const couleur = casse ? claires.danger : claires.muted;
    const dPath = `M ${arrondi(p[0].x)} ${arrondi(p[0].y)} ${p
      .slice(1)
      .map((pt) => `L ${arrondi(pt.x)} ${arrondi(pt.y)}`)
      .join(' ')}`;
    const tirets = casse ? ' stroke-dasharray="6 4"' : '';
    lignes.push(
      `<path d="${dPath}" fill="none" stroke="${couleur}" stroke-width="1.5"${tirets} marker-end="url(#${casse ? 'fleche-cassee' : 'fleche'})" class="${casse ? 'lien casse' : 'lien'}"/>`,
    );
  }
  for (const lien of d.liens) {
    if (!lien.etiquette) continue;
    const t = texteLien(lien);
    const { x, y, largeur } = lien.etiquette;
    lignes.push(
      `<rect x="${arrondi(x - largeur / 2)}" y="${arrondi(y - 8)}" width="${arrondi(largeur)}" height="16" fill="${claires.bg}"/>`,
      `<text x="${arrondi(x)}" y="${arrondi(y + 4)}" text-anchor="middle" fill="${lien.etat === 'casse' ? claires.danger : claires.muted}" font-size="11">${échapper(t)}</text>`,
    );
  }
  for (const noeud of d.noeuds) {
    const x = arrondi(noeud.x - noeud.largeur / 2);
    const y = arrondi(noeud.y - noeud.hauteur / 2);
    const absent = noeud.genre === 'absent';
    const genreClasse = noeud.genre === 'gate' ? 'gate' : absent ? 'noeud absent' : 'noeud';
    const remplissage = noeud.genre === 'gate' ? claires.tint : claires.panel;
    const trait = absent ? claires.danger : noeud.genre === 'gate' ? claires.accent : noeud.alerte ? claires.warning : claires.line;
    const tirets = absent ? ' stroke-dasharray="5 4"' : '';
    lignes.push(`<g class="${genreClasse}" data-id="${échapper(noeud.id)}">`);
    lignes.push(
      `<rect x="${x}" y="${y}" width="${arrondi(noeud.largeur)}" height="${arrondi(noeud.hauteur)}" rx="${r}" fill="${remplissage}" stroke="${trait}" stroke-width="1.5"${tirets}/>`,
    );
    const titreY = arrondi(y + (noeud.detail ? 20 : 14));
    lignes.push(`<text x="${arrondi(noeud.x)}" y="${titreY}" text-anchor="middle" fill="${claires.text}" font-size="14">${échapper(noeud.titre)}</text>`);
    if (noeud.detail) {
      lignes.push(
        `<text x="${arrondi(noeud.x)}" y="${arrondi(titreY + 16)}" text-anchor="middle" fill="${absent ? claires.danger : claires.muted}" font-size="12">${échapper(noeud.detail)}</text>`,
      );
    }
    lignes.push('</g>');
  }
  lignes.push('</svg>');
  return lignes.join('');
}

// Texte d'un libellé Mermaid entre guillemets : les caractères qui ont un sens
// pour Mermaid ou pour le HTML deviennent des entités Mermaid (#quot; …).
export function libelleMermaid(t: string): string {
  const s = t
    .replaceAll('#', '#35;')
    .replaceAll('&', '#amp;')
    .replaceAll('"', '#quot;')
    .replaceAll('<', '#lt;')
    .replaceAll('>', '#gt;')
    .replaceAll('`', '#96;')
    .replaceAll('|', '#124;')
    .replace(/\s+/g, ' ');
  return `"${s}"`;
}

export function versMermaid(entree: Graphe): string {
  const g = completer(entree);
  const sens = g.sens === 'LR' ? 'LR' : 'TB';
  const lignes = [`graph ${sens}`];
  // Identifiants sûrs : n0, n1… quel que soit le nom de la ressource.
  const ids = new Map(g.noeuds.map((n, i) => [n.id, `n${i}`]));
  const declaration = (n: Noeud) => `${ids.get(n.id)}[${libelleMermaid(n.detail ? `${n.titre} (${n.detail})` : n.titre)}]`;
  const groupes = (g.groupes ?? []).filter((gr) => g.noeuds.some((n) => n.groupe === gr.id));
  groupes.forEach((gr, i) => {
    lignes.push(`  subgraph g${i}[${libelleMermaid(gr.titre)}]`);
    for (const n of g.noeuds.filter((x) => x.groupe === gr.id)) lignes.push(`    ${declaration(n)}`);
    lignes.push('  end');
  });
  for (const n of g.noeuds.filter((x) => !groupes.some((gr) => gr.id === x.groupe))) lignes.push(`  ${declaration(n)}`);
  for (const lien of g.liens) {
    const fleche = lien.etat === 'casse' ? '-.->' : '-->';
    const t = texteLien(lien);
    lignes.push(`  ${ids.get(lien.de)} ${fleche}${t ? `|${libelleMermaid(t)}|` : ''} ${ids.get(lien.vers)}`);
  }
  const absents = g.noeuds.filter((n) => n.genre === 'absent');
  if (absents.length) {
    lignes.push('  classDef absent stroke-dasharray: 5 5');
    lignes.push(`  class ${absents.map((n) => ids.get(n.id)).join(',')} absent`);
  }
  return lignes.join('\n');
}

export function equivalentTexte(g: Graphe): string[] {
  const lignes: string[] = [];
  for (const noeud of g.noeuds) {
    lignes.push(`- ${noeud.titre}${noeud.detail ? ` (${noeud.detail})` : ''}`);
  }
  for (const lien of g.liens) {
    lignes.push(`  ${lien.de} → ${lien.vers}${lien.etat === 'casse' ? ' [lien cassé]' : ''}`);
  }
  return lignes;
}

export type { Graphe, Noeud, Lien };
