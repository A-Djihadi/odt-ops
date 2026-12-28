// Comparaison par chemin de deux YAML ou JSON (ticket 9). La lecture passe par
// src/lib/yaml.ts (un seul lecteur pour le lot 2), avec des entiers exacts :
// 1 et "1" diffèrent, 1 et 1.0 aussi, et un grand entier garde ses chiffres.
// L'ordre des clés ne compte pas ; l'ordre des listes compte. Les documents
// Kubernetes sont rapprochés par apiVersion, kind, namespace et name.
import { lireYaml } from '../../lib/yaml.ts';
import type { ErreurLecture } from '../../lib/yaml.ts';
import type { Alerte, Changement, GroupeChemin } from '../../lib/types.ts';

export type Format = 'YAML' | 'JSON';

export interface Lecture {
  format: Format;
  ok: boolean;
  /** Au moins un document est un objet ou une liste. */
  structure: boolean;
  documents: unknown[];
  alertes: Alerte[];
  erreur?: ErreurLecture;
}

type Objet = Record<string, unknown>;
const estObjet = (v: unknown): v is Objet => typeof v === 'object' && v !== null && !Array.isArray(v);

export function semblerJson(texte: string): boolean {
  return /^[\s\uFEFF]*[{[]/.test(texte);
}

export function lire(texte: string): Lecture {
  const format: Format = semblerJson(texte) ? 'JSON' : 'YAML';
  const r = lireYaml(texte.replace(/^\uFEFF/, ''), { entiersExacts: true });
  if (!r.ok) return { format, ok: false, structure: false, documents: [], alertes: [], erreur: r.erreur };
  const documents = r.nbDocuments === 0 ? [] : r.nbDocuments === 1 ? [r.valeur] : (r.valeur as unknown[]);
  const structure = documents.some((d) => typeof d === 'object' && d !== null);
  return { format, ok: true, structure, documents, alertes: r.alertes };
}

// --- Valeurs -------------------------------------------------------------

export function afficher(v: unknown): string {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'bigint') return v.toString();
  if (typeof v === 'number') {
    if (Number.isNaN(v)) return '.nan';
    if (!Number.isFinite(v)) return v > 0 ? '.inf' : '-.inf';
    // Un flottant entier s'écrit 1.0, pour ne pas se confondre avec l'entier 1.
    return Number.isInteger(v) && Math.abs(v) < 1e21 ? v.toFixed(1) : String(v);
  }
  if (Array.isArray(v)) return '[]';
  if (estObjet(v)) return '{}';
  return String(v);
}

function egal(a: unknown, b: unknown): boolean {
  if (typeof a !== typeof b) return false;
  if (typeof a === 'number' && Number.isNaN(a) && Number.isNaN(b as number)) return true;
  if (a === b) return true;
  if (Array.isArray(a)) {
    return Array.isArray(b) && a.length === b.length && a.every((x, i) => egal(x, b[i]));
  }
  if (estObjet(a) && estObjet(b)) {
    const ka = Object.keys(a);
    return ka.length === Object.keys(b).length && ka.every((k) => Object.hasOwn(b, k) && egal(a[k], b[k]));
  }
  return false;
}

// Forme canonique (clés triées) pour reconnaître une liste réordonnée.
function canonique(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonique).join(',')}]`;
  if (estObjet(v)) {
    return `{${Object.keys(v)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonique(v[k])}`)
      .join(',')}}`;
  }
  return `${typeof v}:${afficher(v)}`;
}

const IDENTIFIANT = /^[A-Za-z_$][\w$-]*$/;
const cle = (chemin: string, k: string) =>
  IDENTIFIANT.test(k) ? (chemin ? `${chemin}.${k}` : k) : `${chemin}[${JSON.stringify(k)}]`;
const affichageChemin = (chemin: string) => chemin || '(racine)';

interface Parcours {
  changements: Changement[];
  reordonnees: string[];
  /** Chemins masqués (data, stringData, last-applied) des objets Secret, des deux côtés. */
  masques: string[];
}

const MASQUE = 'valeur masquée';
const DERNIERE_CONFIG = 'kubectl.kubernetes.io/last-applied-configuration';

/** Dans tout objet `kind: Secret`, à n'importe quelle profondeur : data, stringData et l'annotation last-applied. */
function cheminsMasques(v: unknown, chemin: string, sortie: string[]): string[] {
  if (Array.isArray(v)) v.forEach((x, i) => cheminsMasques(x, `${chemin}[${i}]`, sortie));
  else if (estObjet(v)) {
    if (v.kind === 'Secret') {
      sortie.push(cle(chemin, 'data'), cle(chemin, 'stringData'), cle(cle(cle(chemin, 'metadata'), 'annotations'), DERNIERE_CONFIG));
    }
    for (const k of Object.keys(v)) cheminsMasques(v[k], cle(chemin, k), sortie);
  }
  return sortie;
}

const estMasque = (p: Parcours, chemin: string) =>
  p.masques.some((m) => chemin === m || (chemin.startsWith(m) && (chemin[m.length] === '.' || chemin[m.length] === '[')));

function feuilles(v: unknown, chemin: string, sortie: [string, unknown][]): void {
  if (Array.isArray(v) && v.length > 0) v.forEach((x, i) => feuilles(x, `${chemin}[${i}]`, sortie));
  else if (estObjet(v) && Object.keys(v).length > 0) for (const k of Object.keys(v)) feuilles(v[k], cle(chemin, k), sortie);
  else sortie.push([chemin, v]);
}

function retirer(p: Parcours, v: unknown, chemin: string): void {
  const f: [string, unknown][] = [];
  feuilles(v, chemin, f);
  for (const [c, x] of f) {
    p.changements.push(estMasque(p, c) ? { chemin: affichageChemin(c), avant: MASQUE, masque: true } : { chemin: affichageChemin(c), avant: afficher(x) });
  }
}

function ajouter(p: Parcours, v: unknown, chemin: string): void {
  const f: [string, unknown][] = [];
  feuilles(v, chemin, f);
  for (const [c, x] of f) {
    p.changements.push(estMasque(p, c) ? { chemin: affichageChemin(c), apres: MASQUE, masque: true } : { chemin: affichageChemin(c), apres: afficher(x) });
  }
}

function parcourir(p: Parcours, a: unknown, b: unknown, chemin: string): void {
  if (egal(a, b)) return;
  if (estObjet(a) && estObjet(b)) {
    for (const k of Object.keys(a)) {
      if (Object.hasOwn(b, k)) parcourir(p, a[k], b[k], cle(chemin, k));
      else retirer(p, a[k], cle(chemin, k));
    }
    for (const k of Object.keys(b)) if (!Object.hasOwn(a, k)) ajouter(p, b[k], cle(chemin, k));
    return;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length === b.length && a.length > 1) {
      const ca = a.map(canonique).sort();
      const cb = b.map(canonique).sort();
      if (ca.every((x, i) => x === cb[i])) p.reordonnees.push(affichageChemin(chemin));
    }
    const n = Math.max(a.length, b.length);
    for (let i = 0; i < n; i++) {
      const c = `${chemin}[${i}]`;
      if (i >= b.length) retirer(p, a[i], c);
      else if (i >= a.length) ajouter(p, b[i], c);
      else parcourir(p, a[i], b[i], c);
    }
    return;
  }
  const scalaireA = !Array.isArray(a) && !estObjet(a);
  const scalaireB = !Array.isArray(b) && !estObjet(b);
  if (scalaireA && scalaireB) {
    p.changements.push(
      estMasque(p, chemin)
        ? { chemin: affichageChemin(chemin), avant: MASQUE, apres: MASQUE, masque: true }
        : { chemin: affichageChemin(chemin), avant: afficher(a), apres: afficher(b) },
    );
    return;
  }
  // Types différents (objet contre liste ou valeur) : l'ancien retiré, le nouveau ajouté.
  retirer(p, a, chemin);
  ajouter(p, b, chemin);
}

// --- Documents -----------------------------------------------------------

interface Ressource {
  doc: unknown;
  cle?: string;
  libelle: string;
  kind?: string;
  apiVersion?: string;
  name?: string;
  namespace?: string;
}

function ressource(doc: unknown, rang: number, seul: boolean, format: string): Ressource {
  if (estObjet(doc) && typeof doc.kind === 'string' && estObjet(doc.metadata) && typeof doc.metadata.name === 'string') {
    const kind = doc.kind;
    const name = doc.metadata.name;
    const apiVersion = typeof doc.apiVersion === 'string' ? doc.apiVersion : '';
    const namespace = typeof doc.metadata.namespace === 'string' ? doc.metadata.namespace : '';
    return {
      doc,
      cle: JSON.stringify([apiVersion, kind, namespace, name]),
      libelle: `${kind} / ${name}${namespace ? `, namespace ${namespace}` : ''}`,
      kind,
      apiVersion,
      name,
      namespace,
    };
  }
  return { doc, libelle: seul ? format : `Document ${rang + 1}` };
}

const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

export interface ComparaisonStructure {
  groupes: GroupeChemin[];
  alertes: Alerte[];
}

export function comparerStructures(a: Lecture, b: Lecture): ComparaisonStructure {
  const alertes: Alerte[] = [];
  const formats = a.format === b.format ? a.format : `${a.format} et ${b.format}`;
  const ra = a.documents.map((d, i) => ressource(d, i, a.documents.length === 1, formats));
  const rb = b.documents.map((d, i) => ressource(d, i, b.documents.length === 1, formats));

  // Doublons Kubernetes, côté par côté.
  for (const [cote, liste] of [['Avant', ra], ['Après', rb]] as const) {
    const vus = new Map<string, number>();
    for (const r of liste) if (r.cle) vus.set(r.cle, (vus.get(r.cle) ?? 0) + 1);
    for (const [k, n] of vus) {
      if (n < 2) continue;
      const r = liste.find((x) => x.cle === k)!;
      const ns = r.namespace || 'le namespace par défaut';
      alertes.push({
        niveau: 'danger',
        titre: 'Doublon',
        message: `${cote} : ${n === 2 ? 'deux' : n} ${r.kind} ${r.apiVersion} portent le nom ${r.name} dans ${ns}. Renomme l’un des deux.`,
      });
    }
  }

  // Rapprochement : ressources Kubernetes par clé (dans l'ordre d'apparition
  // pour un doublon), autres documents par position entre eux.
  const paires: [Ressource | undefined, Ressource | undefined][] = [];
  const restantsB = new Map<string, Ressource[]>();
  const autresB: Ressource[] = [];
  for (const r of rb) {
    if (r.cle) restantsB.set(r.cle, [...(restantsB.get(r.cle) ?? []), r]);
    else autresB.push(r);
  }
  for (const r of ra) {
    if (r.cle) paires.push([r, restantsB.get(r.cle)?.shift()]);
    else paires.push([r, autresB.shift()]);
  }
  const utilises = new Set(paires.map(([, y]) => y));
  for (const r of rb) if (!utilises.has(r)) paires.push([undefined, r]);

  const groupes: GroupeChemin[] = [];
  const reordonnees: string[] = [];
  for (const [x, y] of paires) {
    if (x && !y) {
      groupes.push({ titre: 'Document retiré', detail: x.libelle, etat: 'retire', changements: [] });
      continue;
    }
    if (!x && y) {
      groupes.push({ titre: 'Document ajouté', detail: y.libelle, etat: 'ajoute', changements: [] });
      continue;
    }
    const p: Parcours = { changements: [], reordonnees, masques: cheminsMasques(y!.doc, '', cheminsMasques(x!.doc, '', [])) };
    parcourir(p, x!.doc, y!.doc, '');
    if (p.changements.length > 0) {
      groupes.push({
        titre: pluriel(p.changements.length, 'modification', 'modifications'),
        detail: y!.libelle,
        changements: p.changements,
      });
    }
  }

  for (const chemin of reordonnees.slice(0, 3)) {
    alertes.push({
      niveau: 'info',
      titre: 'Liste réordonnée',
      message: `La liste ${chemin} garde les mêmes éléments dans un autre ordre. L’ordre d’une liste compte : c’est une différence.`,
    });
  }
  return { groupes, alertes };
}
