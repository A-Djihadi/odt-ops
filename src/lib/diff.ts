// Différence entre deux suites de chaînes (lignes ou mots). Trois étages :
// 1. préfixe et suffixe communs retirés ;
// 2. ancres « patience » : éléments uniques des deux côtés, gardés dans
//    l'ordre par plus longue sous-suite croissante, puis récursion entre deux
//    ancres ;
// 3. sur un petit écart sans ancre, plus longue sous-suite commune exacte ;
//    sur un grand écart sans ancre, tout retiré puis tout ajouté.
// Aucun étage n'est quadratique au-delà de BUDGET : deux textes très
// différents de 1 Mo restent sous la seconde.

export interface Op {
  type: 'egal' | 'retrait' | 'ajout';
  /** Indice dans la suite « avant » (egal, retrait). */
  a?: number;
  /** Indice dans la suite « après » (egal, ajout). */
  b?: number;
}

// Cellules de la table de plus longue sous-suite commune : 4 Mo au plus.
const BUDGET = 1_000_000;
const PROFONDEUR_MAX = 64;

export function differencier(a: readonly string[], b: readonly string[]): Op[] {
  // Chaînes vers entiers : les comparaisons deviennent des égalités d'entiers.
  const ids = new Map<string, number>();
  const coder = (s: string) => {
    let id = ids.get(s);
    if (id === undefined) {
      id = ids.size;
      ids.set(s, id);
    }
    return id;
  };
  const x = Int32Array.from(a, coder);
  const y = Int32Array.from(b, coder);
  const ops: Op[] = [];
  ecart(x, 0, x.length, y, 0, y.length, ops, 0);
  return ops;
}

function ecart(
  x: Int32Array,
  a0: number,
  a1: number,
  y: Int32Array,
  b0: number,
  b1: number,
  ops: Op[],
  profondeur: number,
): void {
  // Préfixe commun.
  while (a0 < a1 && b0 < b1 && x[a0] === y[b0]) {
    ops.push({ type: 'egal', a: a0++, b: b0++ });
  }
  // Suffixe commun, émis après le milieu.
  let fin = 0;
  while (a1 - fin > a0 && b1 - fin > b0 && x[a1 - fin - 1] === y[b1 - fin - 1]) fin++;
  const ma1 = a1 - fin;
  const mb1 = b1 - fin;

  milieu(x, a0, ma1, y, b0, mb1, ops, profondeur);

  for (let k = 0; k < fin; k++) ops.push({ type: 'egal', a: ma1 + k, b: mb1 + k });
}

function milieu(
  x: Int32Array,
  a0: number,
  a1: number,
  y: Int32Array,
  b0: number,
  b1: number,
  ops: Op[],
  profondeur: number,
): void {
  const n = a1 - a0;
  const m = b1 - b0;
  if (n === 0 && m === 0) return;
  if (n === 0 || m === 0) {
    toutRemplacer(a0, a1, b0, b1, ops);
    return;
  }

  const ancres = profondeur < PROFONDEUR_MAX ? ancresPatience(x, a0, a1, y, b0, b1) : [];
  if (ancres.length > 0) {
    let pa = a0;
    let pb = b0;
    for (const [ia, ib] of ancres) {
      ecart(x, pa, ia, y, pb, ib, ops, profondeur + 1);
      ops.push({ type: 'egal', a: ia, b: ib });
      pa = ia + 1;
      pb = ib + 1;
    }
    ecart(x, pa, a1, y, pb, b1, ops, profondeur + 1);
    return;
  }

  if (n * m <= BUDGET) {
    sousSuiteCommune(x, a0, a1, y, b0, b1, ops);
    return;
  }
  toutRemplacer(a0, a1, b0, b1, ops);
}

function toutRemplacer(a0: number, a1: number, b0: number, b1: number, ops: Op[]): void {
  for (let i = a0; i < a1; i++) ops.push({ type: 'retrait', a: i });
  for (let j = b0; j < b1; j++) ops.push({ type: 'ajout', b: j });
}

// Éléments présents une seule fois de chaque côté, puis plus longue suite
// croissante de leurs positions (tri par patience, O(k log k)).
function ancresPatience(
  x: Int32Array,
  a0: number,
  a1: number,
  y: Int32Array,
  b0: number,
  b1: number,
): [number, number][] {
  const compte = new Map<number, number>(); // id -> position dans x, ou -1 si répété
  for (let i = a0; i < a1; i++) compte.set(x[i], compte.has(x[i]) ? -1 : i);
  const dansY = new Map<number, number>();
  for (let j = b0; j < b1; j++) {
    const id = y[j];
    if (!compte.has(id) || compte.get(id) === -1) continue;
    dansY.set(id, dansY.has(id) ? -1 : j);
  }
  const paires: [number, number][] = [];
  for (let i = a0; i < a1; i++) {
    const j = dansY.get(x[i]);
    if (j !== undefined && j !== -1 && compte.get(x[i]) === i) paires.push([i, j]);
  }
  if (paires.length === 0) return [];

  // Plus longue sous-suite croissante sur j.
  const piles: number[] = []; // indice dans paires du sommet de chaque pile
  const precedent = new Int32Array(paires.length).fill(-1);
  for (let k = 0; k < paires.length; k++) {
    const j = paires[k][1];
    let bas = 0;
    let haut = piles.length;
    while (bas < haut) {
      const mil = (bas + haut) >> 1;
      if (paires[piles[mil]][1] < j) bas = mil + 1;
      else haut = mil;
    }
    if (bas > 0) precedent[k] = piles[bas - 1];
    piles[bas] = k;
  }
  const suite: [number, number][] = [];
  for (let k = piles[piles.length - 1]; k !== -1; k = precedent[k]) suite.push(paires[k]);
  return suite.reverse();
}

// Plus longue sous-suite commune exacte, table remplie depuis la fin.
function sousSuiteCommune(
  x: Int32Array,
  a0: number,
  a1: number,
  y: Int32Array,
  b0: number,
  b1: number,
  ops: Op[],
): void {
  const n = a1 - a0;
  const m = b1 - b0;
  const l = new Int32Array((n + 1) * (m + 1));
  const w = m + 1;
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      l[i * w + j] =
        x[a0 + i] === y[b0 + j] ? l[(i + 1) * w + j + 1] + 1 : Math.max(l[(i + 1) * w + j], l[i * w + j + 1]);
    }
  }
  let i = 0;
  let j = 0;
  // Les retraits passent avant les ajouts dans un même bloc modifié.
  const retraits: Op[] = [];
  const ajouts: Op[] = [];
  const vider = () => {
    ops.push(...retraits, ...ajouts);
    retraits.length = 0;
    ajouts.length = 0;
  };
  while (i < n && j < m) {
    if (x[a0 + i] === y[b0 + j]) {
      vider();
      ops.push({ type: 'egal', a: a0 + i, b: b0 + j });
      i++;
      j++;
    } else if (l[(i + 1) * w + j] >= l[i * w + j + 1]) {
      retraits.push({ type: 'retrait', a: a0 + i++ });
    } else {
      ajouts.push({ type: 'ajout', b: b0 + j++ });
    }
  }
  while (i < n) retraits.push({ type: 'retrait', a: a0 + i++ });
  while (j < m) ajouts.push({ type: 'ajout', b: b0 + j++ });
  vider();
}

// Mots, suites d'espaces et signes isolés : la concaténation redonne le texte.
// Un nombre à points (version, adresse, quantité), avec suffixe éventuel, est un seul mot.
const MOT = /(?<![\p{L}\p{M}\p{N}_])[vV]?\p{N}+(?:\.\p{N}+)+(?:[-+]?[\p{L}\p{N}_]+)*|[\p{L}\p{M}\p{N}_]+|\s+|[^\p{L}\p{M}\p{N}_\s]/gu;

export function decouperMots(texte: string): string[] {
  return texte.match(MOT) ?? [];
}
