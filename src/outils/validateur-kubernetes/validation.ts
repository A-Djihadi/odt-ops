// Validation d'un manifest Kubernetes contre les validateurs Ajv compilés au
// build (scripts/schemas-kubernetes.mjs). Fonction pure : le module de la
// version choisie est passé en argument, le chargement vit dans outil.ts.
//
// Règle de sécurité : aucun message ne reprend une valeur du manifest. Les
// messages citent des chemins, des noms de champs et des valeurs permises par
// le schéma, jamais ce que l'utilisateur a écrit (valeurs d'un Secret).
import { lireYaml } from '../../lib/yaml.ts';
import type { Chemin, DocumentLu, Position } from '../../lib/yaml.ts';
import type { Diagnostic, Resultat } from '../../lib/types.ts';

export interface ErreurAjv {
  instancePath: string;
  schemaPath: string;
  keyword: string;
  params: Record<string, unknown>;
}
export type Validateur = ((donnee: unknown) => boolean) & { errors?: ErreurAjv[] | null };
type Squelette = string | 0 | { p?: Record<string, Squelette>; i?: Squelette; a?: Squelette };
export interface ModuleSchemas {
  version: string;
  types: Record<string, string>;
  champs: Record<string, Squelette>;
  [exportation: string]: unknown;
}

export const MAX_DOCUMENTS = 300;
const MAX_ERREURS_PAR_DOCUMENT = 20;
const MAX_LONGUEUR_NOM = 80;

export interface Verdict {
  titre: string;
  kind: string;
  nom: string;
  etat: 'correct' | 'erreur' | 'non-verifie';
  erreurs: { chemin: string; message: string; position: Position }[];
  message?: string;
  secret: boolean;
}

// ---------- Chemins ----------

function cheminTexte(chemin: Chemin): string {
  let s = '';
  for (const seg of chemin) {
    if (typeof seg === 'number') s += `[${seg}]`;
    else if (/^[A-Za-z_$][\w$-]*$/.test(seg)) s += s ? `.${seg}` : seg;
    else s += `[${JSON.stringify(seg)}]`;
  }
  return s;
}

function versChemin(pointeur: string, donnee: unknown): Chemin {
  if (!pointeur) return [];
  const chemin: Chemin = [];
  let courant: unknown = donnee;
  for (const brut of pointeur.slice(1).split('/')) {
    const seg = brut.replaceAll('~1', '/').replaceAll('~0', '~');
    if (Array.isArray(courant) && /^\d+$/.test(seg)) {
      chemin.push(Number(seg));
      courant = courant[Number(seg)];
    } else {
      chemin.push(seg);
      courant = courant && typeof courant === 'object' ? Object.getOwnPropertyDescriptor(courant, seg)?.value : undefined;
    }
  }
  return chemin;
}

function valeurA(donnee: unknown, chemin: Chemin): unknown {
  let courant = donnee;
  for (const seg of chemin) {
    if (!courant || typeof courant !== 'object') return undefined;
    courant = Object.getOwnPropertyDescriptor(courant, String(seg))?.value;
  }
  return courant;
}

// ---------- Suggestion du champ le plus proche ----------

function distance(a: string, b: string): number {
  const ligne = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = ligne[0];
    ligne[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const avant = ligne[j];
      ligne[j] = Math.min(ligne[j] + 1, ligne[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = avant;
    }
  }
  return ligne[b.length];
}

function champsA(mod: ModuleSchemas, racine: string, chemin: Chemin): string[] {
  let noeud: Squelette | undefined = racine;
  for (const seg of chemin) {
    while (typeof noeud === 'string') noeud = mod.champs[noeud];
    if (!noeud) return [];
    if (typeof seg === 'number') noeud = noeud.i;
    else noeud = noeud.p && Object.hasOwn(noeud.p, seg) ? noeud.p[seg] : noeud.a;
  }
  while (typeof noeud === 'string') noeud = mod.champs[noeud];
  return noeud && noeud.p ? Object.keys(noeud.p) : [];
}

export function plusProche(champ: string, permis: string[]): string | null {
  let meilleur: string | null = null;
  let score = Infinity;
  for (const p of permis) {
    const d = p.toLowerCase() === champ.toLowerCase() ? 0 : distance(champ, p);
    if (d < score) {
      score = d;
      meilleur = p;
    }
  }
  const seuil = Math.max(1, Math.floor(champ.length / 3));
  return meilleur !== null && score <= seuil ? meilleur : null;
}

// ---------- Messages ----------

const TYPES: Record<string, string> = {
  string: 'un texte',
  integer: 'un entier',
  number: 'un nombre',
  boolean: 'un booléen (true ou false)',
  object: 'un objet',
  array: 'une liste',
};

function typesAttendus(types: unknown[]): string {
  const noms = [...new Set(types.flatMap((t) => (Array.isArray(t) ? t : String(t).split(','))))]
    .filter((t) => t !== 'null')
    .map((t) => TYPES[String(t)] ?? String(t));
  return noms.length > 1 ? `${noms.slice(0, -1).join(', ')} ou ${noms[noms.length - 1]}` : (noms[0] ?? 'une autre valeur');
}

function conseilType(attendus: string[], valeur: unknown): string {
  if (valeur === null) return ' Ce champ ne peut pas être vide.';
  if ((attendus.includes('integer') || attendus.includes('number')) && typeof valeur === 'string' && /^-?\d+(\.\d+)?$/.test(valeur)) {
    return ' Retire les guillemets.';
  }
  const nombre = attendus.includes('integer') || attendus.includes('number');
  if (attendus.includes('string') && !nombre && (typeof valeur === 'number' || typeof valeur === 'boolean')) {
    return ' Mets la valeur entre guillemets.';
  }
  return '';
}

function traduire(
  erreurs: ErreurAjv[],
  donnee: unknown,
  doc: DocumentLu,
  prefixe: Chemin,
  mod: ModuleSchemas,
  racine: string,
): Verdict['erreurs'] {
  // oneOf (texte ou entier, quantité) : un seul message par chemin, avec les
  // types de chaque branche, au lieu d'une erreur par branche.
  const unDe = erreurs.filter((e) => e.keyword === 'oneOf');
  const absorbees = new Set<ErreurAjv>();
  const typesUnDe = new Map<ErreurAjv, unknown[]>();
  for (const o of unDe) {
    const types: unknown[] = [];
    for (const e of erreurs) {
      if (e !== o && e.instancePath === o.instancePath && e.schemaPath.startsWith(`${o.schemaPath}/`)) {
        absorbees.add(e);
        if (e.keyword === 'type') types.push(e.params.type);
      }
    }
    typesUnDe.set(o, types);
  }
  const sortie: Verdict['erreurs'] = [];
  const vus = new Set<string>();
  for (const e of erreurs) {
    if (absorbees.has(e)) continue;
    const chemin = versChemin(e.instancePath, donnee);
    const valeur = valeurA(donnee, chemin);
    let cible = chemin;
    let cle = false;
    let message: string;
    switch (e.keyword) {
      case 'additionalProperties': {
        const champ = String(e.params.additionalProperty);
        cible = [...chemin, champ];
        cle = true;
        const proche = plusProche(champ, champsA(mod, racine, chemin));
        message = proche ? `Champ inconnu. Remplace ${champ} par ${proche}.` : 'Champ inconnu. Retire-le ou vérifie son orthographe.';
        break;
      }
      case 'required': {
        const champ = String(e.params.missingProperty);
        message = `Champ requis manquant. Ajoute ${cheminTexte([...prefixe, ...chemin, champ])}.`;
        cible = chemin;
        cle = true;
        const position = cible.length ? doc.position([...prefixe, ...cible], true) : doc.position(prefixe);
        const cleVue = `${cheminTexte([...chemin, champ])}|${message}`;
        if (!vus.has(cleVue)) {
          vus.add(cleVue);
          sortie.push({ chemin: cheminTexte([...prefixe, ...chemin, champ]), message, position });
        }
        continue;
      }
      case 'type': {
        const attendus = [e.params.type].flat().map(String);
        message = `Mauvais type. Ce champ attend ${typesAttendus(attendus)}.${conseilType(attendus, valeur)}`;
        break;
      }
      case 'oneOf': {
        const types = typesUnDe.get(e) ?? [];
        message =
          valeur === null
            ? 'Valeur vide refusée ici. Donne une valeur ou retire le champ.'
            : `Mauvais type. Ce champ attend ${typesAttendus(types)}.${conseilType(types.flat().flatMap((t) => String(t).split(',')), valeur)}`;
        break;
      }
      case 'enum': {
        const permis = (e.params.allowedValues as unknown[]).filter((v) => v !== null).map(String);
        message = `Valeur hors liste. Valeurs possibles : ${permis.join(', ')}.`;
        break;
      }
      default:
        message = `Valeur refusée par le schéma (règle ${e.keyword}).`;
    }
    const complet = [...prefixe, ...cible];
    const cleVue = `${cheminTexte(complet)}|${message}`;
    if (vus.has(cleVue)) continue;
    vus.add(cleVue);
    sortie.push({ chemin: cheminTexte(complet), message, position: doc.position(complet, cle) });
  }
  return sortie;
}

// ---------- Ressources ----------

function estObjet(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function nomRessource(v: Record<string, unknown>): string {
  const meta = v['metadata'];
  const nom = estObjet(meta) && typeof meta['name'] === 'string' && meta['name'] ? meta['name'] : 'sans nom';
  return nom.length > MAX_LONGUEUR_NOM ? `${nom.slice(0, MAX_LONGUEUR_NOM)}…` : nom;
}

function texte(v: unknown): string | null {
  return typeof v === 'string' && v ? v : null;
}

// Groupe d'API de Kubernetes lui-même (et non d'une CRD) : pas de point
// (`apps`, `batch`, `extensions`) ou un nom en `.k8s.io`.
function groupeNatif(apiVersion: string): boolean {
  if (!apiVersion.includes('/')) return true;
  const groupe = apiVersion.split('/')[0];
  return !groupe.includes('.') || groupe.endsWith('.k8s.io');
}

const SECRET = /^Secret(List)?$/;

function verifier(
  valeur: unknown,
  doc: DocumentLu,
  prefixe: Chemin,
  mod: ModuleSchemas,
  mineure: string,
  dansSecret: boolean,
): Verdict[] {
  if (!estObjet(valeur)) {
    return [
      {
        titre: 'Document',
        kind: '',
        nom: '',
        etat: 'erreur',
        secret: dansSecret,
        erreurs: [
          {
            chemin: cheminTexte(prefixe) || '(document)',
            message: 'Ce document n’est pas une ressource. Une ressource est un objet avec apiVersion et kind.',
            position: doc.position(prefixe),
          },
        ],
      },
    ];
  }
  const kind = texte(valeur['kind']);
  const apiVersion = texte(valeur['apiVersion']);
  const secret = dansSecret || (kind !== null && SECRET.test(kind));
  const titre = `${kind ?? 'Sans kind'} / ${nomRessource(valeur)}`;
  const meta = valeur['metadata'];
  const ident = { kind: kind ?? '', nom: estObjet(meta) && typeof meta['name'] === 'string' ? meta['name'] : '' };

  // kind: List (kubectl get -o yaml) : chaque élément est vérifié seul.
  if (kind === 'List' && apiVersion === 'v1' && Array.isArray(valeur['items'])) {
    const items = valeur['items'] as unknown[];
    const contientSecret = items.some((it) => estObjet(it) && texte(it['kind']) !== null && SECRET.test(String(it['kind'])));
    return items.flatMap((it, i) => verifier(it, doc, [...prefixe, 'items', i], mod, mineure, secret || contientSecret));
  }

  for (const [champ, present] of [
    ['apiVersion', apiVersion],
    ['kind', kind],
  ] as const) {
    if (present === null) {
      return [
        {
          titre,
          ...ident,
          etat: 'erreur',
          secret,
          erreurs: [{ chemin: cheminTexte([...prefixe, champ]), message: `Champ ${champ} manquant. Chaque ressource en a besoin.`, position: doc.position(prefixe) }],
        },
      ];
    }
  }

  const id = `${apiVersion}/${kind}`;
  const nomExport = Object.hasOwn(mod.types, id) ? mod.types[id] : undefined;
  const valider = nomExport ? (mod[nomExport] as Validateur) : undefined;
  if (!valider) {
    const autres = Object.keys(mod.types)
      .filter((t) => t.endsWith(`/${kind}`) && !t.endsWith('List'))
      .map((t) => t.slice(0, -(kind!.length + 1)));
    let message: string;
    if (kind === 'CustomResourceDefinition') message = 'Le validateur ne vérifie pas les définitions de CRD.';
    else if (!groupeNatif(apiVersion!)) message = 'Ressource personnalisée (CRD) : le validateur ne couvre pas ce type de ressource.';
    else if (autres.length) message = `apiVersion retirée : ${apiVersion} n’existe plus pour ${kind} en Kubernetes ${mineure}. Utilise ${autres.join(' ou ')}.`;
    else message = `Type inconnu de Kubernetes ${mineure} : ${kind} en ${apiVersion} n’existe pas ou a été retiré.`;
    return [{ titre, ...ident, etat: 'non-verifie', secret, erreurs: [], message }];
  }

  const ok = valider(valeur);
  const erreurs = ok ? [] : traduire(valider.errors ?? [], valeur, doc, prefixe, mod, `R:${id}`);
  return [{ titre, ...ident, etat: erreurs.length ? 'erreur' : 'correct', secret, erreurs }];
}

function pluriel(n: number, un: string, plusieurs: string): string {
  return `${n} ${n > 1 ? plusieurs : un}`;
}

// Lignes autour de la première erreur, pour « Voir la ligne en erreur ».
// Jamais pour un Secret : l'extrait montrerait ses valeurs.
function extrait(source: string, ligne: number): { numero: number; texte: string; erreur?: boolean }[] {
  const lignes = source.split('\n');
  const debut = Math.max(1, ligne - 3);
  const fin = Math.min(lignes.length, ligne + 1);
  const sortie = [];
  for (let n = debut; n <= fin; n++) sortie.push({ numero: n, texte: lignes[n - 1] ?? '', erreur: n === ligne || undefined });
  return sortie;
}

export type Analyse = { ok: false; resultat: Resultat } | { ok: true; verdicts: Verdict[] };

// Verdict de chaque ressource, dans l'ordre du fichier (éléments d'une List
// à plat). Comparé à `kubeconform -strict` par kubeconform.test.ts.
export function analyser(texteSource: string, mod: ModuleSchemas): Analyse {
  const mineure = mod.version.replace(/^(\d+\.\d+)\..*$/, '$1');
  const lu = lireYaml(texteSource, { yaml11: true, documents: true, maxDocuments: 100_000 });
  if (!lu.ok) return { ok: false, resultat: { ok: false, erreur: lu.erreur ?? { message: 'Ton YAML contient une erreur de syntaxe.' } } };
  const documents = (lu.documents ?? []).filter((d) => !d.vide);
  if (documents.length === 0) {
    return { ok: false, resultat: { ok: true, sorties: [{ type: 'phrase', titre: 'Aucun document', texte: 'Colle un manifest pour le vérifier.' }], alertes: [] } };
  }
  if (documents.length > MAX_DOCUMENTS) {
    return {
      ok: false,
      resultat: { ok: false, erreur: { titre: 'Trop de documents', message: `Sépare ton manifest en fichiers de ${MAX_DOCUMENTS} documents au maximum.` } },
    };
  }

  const verdicts: Verdict[] = [];
  for (const doc of documents) {
    const v = verifier(doc.valeur, doc, [], mod, mineure, false);
    // Clé dupliquée : refusée, comme `kubeconform -strict` et `kubectl`.
    if (doc.doublons.length && v.length) {
      const premier = v[0];
      premier.etat = 'erreur';
      premier.erreurs.unshift(
        ...doc.doublons.map((d) => ({
          chemin: cheminTexte(d.chemin),
          message: `Clé dupliquée. Garde une seule clé ${String(d.chemin[d.chemin.length - 1])}.`,
          position: d.position,
        })),
      );
    }
    verdicts.push(...v);
  }
  return { ok: true, verdicts };
}

export function valider(texteSource: string, mod: ModuleSchemas): Resultat {
  const mineure = mod.version.replace(/^(\d+\.\d+)\..*$/, '$1');
  const analyse = analyser(texteSource, mod);
  if (!analyse.ok) return analyse.resultat;
  const { verdicts } = analyse;

  const diagnostics: Diagnostic[] = [];
  let nbErreurs = 0;
  let nbNonVerifies = 0;
  let premiere: { position: Position; secret: boolean } | null = null;
  for (const v of verdicts) {
    if (v.etat === 'correct') {
      diagnostics.push({ niveau: 'succes', titre: v.titre, statut: 'Correct', message: '' });
    } else if (v.etat === 'non-verifie') {
      nbNonVerifies += 1;
      diagnostics.push({ niveau: 'attention', titre: v.titre, statut: 'Non vérifiée', message: v.message ?? '' });
    } else {
      for (const e of v.erreurs.slice(0, MAX_ERREURS_PAR_DOCUMENT)) {
        nbErreurs += 1;
        premiere ??= { position: e.position, secret: v.secret };
        diagnostics.push({
          niveau: 'danger',
          titre: v.titre,
          statut: `Erreur : Ligne ${e.position.ligne}, colonne ${e.position.colonne}`,
          chemin: e.chemin,
          message: e.message,
        });
      }
      if (v.erreurs.length > MAX_ERREURS_PAR_DOCUMENT) {
        diagnostics.push({ niveau: 'danger', titre: v.titre, statut: 'Autres erreurs', message: `${v.erreurs.length - MAX_ERREURS_PAR_DOCUMENT} erreurs de plus. Corrige les premières puis relance.` });
      }
    }
  }

  const parties = [];
  if (nbErreurs) parties.push(pluriel(nbErreurs, 'erreur', 'erreurs'));
  if (nbNonVerifies) parties.push(pluriel(nbNonVerifies, 'non vérifiée', 'non vérifiées'));
  const resume = parties.length ? parties.join(', ') : `Conforme au schéma ${mineure}`;
  return {
    ok: true,
    sorties: [
      {
        type: 'diagnostics',
        titre: pluriel(verdicts.length, 'document', 'documents'),
        resume,
        diagnostics,
        extrait: premiere
          ? premiere.secret
            ? { masque: 'Extrait masqué : l’erreur est dans un Secret.' }
            : { lignes: extrait(texteSource, premiere.position.ligne) }
          : undefined,
      },
    ],
    alertes: [],
  };
}
