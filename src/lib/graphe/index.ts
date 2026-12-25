// Brique graphe (ADR-0007) : dispose les nœuds avec dagre et produit un SVG
// autonome (attributs de présentation uniquement) et un texte Mermaid.
// Tout texte est échappé. Au-delà de 300 nœuds, la disposition est refusée.
import { Graph, layout } from '@dagrejs/dagre';
import type { Graphe, Noeud, Lien } from '../types.ts';
import { claires } from './couleurs.ts';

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
}

export interface GrapheDispose {
  noeuds: NoeudDispose[];
  liens: LienDispose[];
  largeur: number;
  hauteur: number;
}

const LARGEUR_CARACTERE = 7;
const HAUTEUR_LIGNE = 18;
const REMPLISSAGE = 16;

function mesurer(noeud: Noeud): { largeur: number; hauteur: number } {
  const lignes = [noeud.titre, noeud.detail ?? ''];
  const largeur = Math.max(...lignes.map((l) => l.length)) * LARGEUR_CARACTERE + REMPLISSAGE * 2;
  const hauteur = (noeud.detail ? HAUTEUR_LIGNE * 2 : HAUTEUR_LIGNE) + REMPLISSAGE;
  return { largeur: Math.max(largeur, 64), hauteur };
}

export function disposer(g: Graphe): GrapheDispose {
  if (g.noeuds.length > MAX_NŒUDS) {
    throw new Error('Le schéma dépasse la limite de 300 nœuds. Réduis le nombre de nœuds.');
  }
  const graphe = new Graph({ multigraph: true });
  graphe.setGraph({
    rankdir: g.sens,
    nodesep: 30,
    ranksep: 60,
    marginx: 12,
    marginy: 12,
  });
  graphe.setDefaultEdgeLabel(() => ({}));

  const mesures = new Map<string, { largeur: number; hauteur: number }>();
  for (const noeud of g.noeuds) {
    const m = mesurer(noeud);
    mesures.set(noeud.id, m);
    graphe.setNode(noeud.id, { width: m.largeur, height: m.hauteur });
  }
  for (const lien of g.liens) {
    if (g.noeuds.some((n) => n.id === lien.de) && g.noeuds.some((n) => n.id === lien.vers)) {
      graphe.setEdge(lien.de, lien.vers);
    }
  }

  layout(graphe);

  const noeuds: NoeudDispose[] = g.noeuds.map((n) => {
    const pos = graphe.node(n.id) as { x: number; y: number; width: number; height: number };
    return { ...n, x: pos.x, y: pos.y, largeur: pos.width, hauteur: pos.height };
  });
  const parId = new Map(noeuds.map((n) => [n.id, n]));
  const liens: LienDispose[] = g.liens.map((l) => {
    const points = (graphe.edge(l.de, l.vers) as { points?: { x: number; y: number }[] } | undefined)?.points ?? [];
    const de = parId.get(l.de);
    const vers = parId.get(l.vers);
    if (de && vers && points.length === 0) {
      points.push({ x: de.x, y: de.y }, { x: vers.x, y: vers.y });
    }
    return { ...l, points };
  });

  return {
    noeuds,
    liens,
    largeur: graphe.graph().width ?? 0,
    hauteur: graphe.graph().height ?? 0,
  };
}

function échapper(s: string): string {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

export function versSvg(d: GrapheDispose): string {
  const r = 6;
  const lignes: string[] = [];
  lignes.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${d.largeur}" height="${d.hauteur}" viewBox="0 0 ${d.largeur} ${d.hauteur}" class="graphe" role="img">`,
  );
  for (const lien of d.liens) {
    const p = lien.points;
    if (p.length < 2) continue;
    const couleur = lien.etat === 'casse' ? claires.danger : claires.line;
    const dPath = `M ${p[0].x} ${p[0].y} ${p.slice(1).map((pt) => `L ${pt.x} ${pt.y}`).join(' ')}`;
    lignes.push(`<path d="${dPath}" fill="none" stroke="${couleur}" stroke-width="1.5" class="lien"/>`);
  }
  for (const noeud of d.noeuds) {
    const x = noeud.x - noeud.largeur / 2;
    const y = noeud.y - noeud.hauteur / 2;
    const genreClasse = noeud.genre === 'gate' ? 'gate' : 'noeud';
    const remplissage = noeud.genre === 'gate' ? claires.tint : claires.panel;
    const trait = noeud.genre === 'gate' ? claires.accent : noeud.alerte ? claires.warning : claires.line;
    lignes.push(`<g class="${genreClasse}" data-id="${échapper(noeud.id)}">`);
    lignes.push(`<rect x="${x}" y="${y}" width="${noeud.largeur}" height="${noeud.hauteur}" rx="${r}" fill="${remplissage}" stroke="${trait}" stroke-width="1.5"/>`);
    const titreY = y + (noeud.detail ? 20 : 14);
    lignes.push(`<text x="${noeud.x}" y="${titreY}" text-anchor="middle" fill="${claires.text}" font-size="14">${échapper(noeud.titre)}</text>`);
    if (noeud.detail) {
      lignes.push(`<text x="${noeud.x}" y="${titreY + 16}" text-anchor="middle" fill="${claires.muted}" font-size="12">${échapper(noeud.detail)}</text>`);
    }
    lignes.push('</g>');
  }
  lignes.push('</svg>');
  return lignes.join('');
}

export function versMermaid(g: Graphe): string {
  const sens = g.sens === 'LR' ? 'LR' : 'TB';
  const lignes = [`graph ${sens}`];
  const libelle = (t: string) => `"${t.replaceAll('"', '#quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}"`;
  for (const noeud of g.noeuds) {
    const forme = noeud.genre === 'gate' ? `[${libelle(noeud.titre)}]` : `[${libelle(noeud.titre)}]`;
    lignes.push(`  ${noeud.id}${forme}`);
  }
  for (const lien of g.liens) {
    const fleche = lien.etat === 'casse' ? '-.->' : '-->';
    lignes.push(`  ${lien.de} ${fleche}${lien.libelle ? `|${libelle(lien.libelle)}|` : ''} ${lien.vers}`);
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
