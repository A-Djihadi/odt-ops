// Lecture YAML commune aux outils du lot 2 (ticket 14, ADR-0011). Un seul
// chemin d'analyse pour le validateur, le comparateur et le visualiseur :
// multi-documents, limite d'alias (expansion, pas nombre de références),
// positions en ligne/colonne sur le fichier entier, clés dupliquées (avec la
// ligne de chaque occurrence), alias inconnus et circulaires, pertes
// silencieuses du JSON, et un conseil exact par type d'erreur.
import { parseAllDocuments, isMap, isScalar, isSeq, isAlias } from 'yaml';
import type { Document, ParsedNode, Tags, YAMLError } from 'yaml';
import type { Alerte } from './types.ts';

// Nombre d'entités développées par les alias : une bombe (développement
// exponentiel) dépasse ce seuil dès la première référence ; des références
// légitimes vers une valeur courte restent sous le seuil (110, par exemple).
const MAX_ALIAS = 1000;
const MAX_DOCUMENTS = 200;

// Booléens qui changent de sens entre YAML 1.1 (booléens) et 1.2 (texte).
const BOOLEENS_1_1 = /^(?:yes|no|on|off)$/i;

export interface ErreurLecture {
  titre?: string;
  message: string;
  ligne?: number;
  colonne?: number;
}

export interface LectureYaml {
  ok: boolean;
  valeur: unknown;
  json: string;
  nbDocuments: number;
  alertes: Alerte[];
  erreur?: ErreurLecture;
  /** Avec `documents: true` seulement. */
  documents?: DocumentLu[];
}

// Offset du premier caractère de chaque ligne, calculé une fois pour tout le
// fichier : la position ligne/colonne d'un offset devient une recherche
// dichotomique, jamais une relecture du texte (lenteur quadratique).
function debutsDeLigne(source: string): number[] {
  const debuts = [0];
  for (let i = 0; i < source.length; i++) {
    if (source[i] === '\n') debuts.push(i + 1);
  }
  return debuts;
}

function ligneColonne(debuts: number[], offset: number): { ligne: number; colonne: number } {
  let bas = 0;
  let haut = debuts.length - 1;
  while (bas < haut) {
    const milieu = (bas + haut + 1) >> 1;
    if (debuts[milieu] <= offset) bas = milieu;
    else haut = milieu - 1;
  }
  return { ligne: bas + 1, colonne: offset - debuts[bas] + 1 };
}

// Colonne du premier caractère non blanc de la ligne 1-indexée donnée.
function premierNonBlanc(source: string, ligne: number): number {
  const lignes = source.split('\n');
  const contenu = lignes[ligne - 1] ?? '';
  return contenu.search(/\S/) + 1; // search renvoie -1 si rien → colonne 0
}

// Offset de l'ouverture d'un guillemet jamais refermé avant `limite`.
function ouvertureGuillemet(source: string, limite: number): number {
  let guillemet: string | null = null;
  let ouverture = -1;
  for (let i = 0; i < limite && i < source.length; i++) {
    const c = source[i];
    if (guillemet) {
      if (c === '\\') {
        i++;
        continue;
      }
      if (c === guillemet) guillemet = null;
    } else if (c === '"' || c === "'") {
      guillemet = c;
      ouverture = i;
    }
  }
  return guillemet ? ouverture : -1;
}

// Offset de l'ouverture d'un délimiteur (crochet ou accolade) jamais refermé
// avant `limite`, en ignorant les délimiteurs dans les chaînes fermées.
function ouvertureDelimiteur(source: string, limite: number, ouvrant: string, fermant: string): number {
  const pile: number[] = [];
  let guillemet: string | null = null;
  for (let i = 0; i < limite && i < source.length; i++) {
    const c = source[i];
    if (guillemet) {
      if (c === '\\') {
        i++;
        continue;
      }
      if (c === guillemet) guillemet = null;
      continue;
    }
    if (c === '"' || c === "'") {
      guillemet = c;
      continue;
    }
    if (c === ouvrant) pile.push(i);
    else if (c === fermant) pile.pop();
  }
  return pile.length ? pile[pile.length - 1] : -1;
}

// « aux lignes 1 et 3 » pour des lignes distinctes, « 2 fois à la ligne 1 »
// quand la clé revient plusieurs fois sur la même ligne.
function apparaitTexte(lignes: number[]): string {
  const uniques = [...new Set(lignes)];
  if (uniques.length === 1) {
    return lignes.length === 1 ? `à la ligne ${uniques[0]}` : `${lignes.length} fois à la ligne ${uniques[0]}`;
  }
  if (uniques.length === 2) return `aux lignes ${uniques[0]} et ${uniques[1]}`;
  const debut = uniques.slice(0, -1).join(', ');
  return `aux lignes ${debut} et ${uniques[uniques.length - 1]}`;
}

// Parmi les erreurs d'un document, celle qui pointe l'endroit à corriger.
// Une clé implicite sur plusieurs lignes (mapping imbriqué sous un scalaire)
// est plus parlante que son erreur compagnon de « clé de bloc ».
function erreurPrincipale(errs: YAMLError[]): YAMLError | null {
  if (errs.length === 0) return null;
  const multiligne = errs.find((e) => e.code === 'MULTILINE_IMPLICIT_KEY');
  if (multiligne) return multiligne;
  return errs[0];
}

function analyserErreur(err: YAMLError, source: string, debuts: number[]): ErreurLecture {
  const linePos = err.linePos;
  const premier = linePos?.[0];
  const dernier = linePos?.[linePos.length - 1];

  if (err.code === 'TAB_AS_INDENT') {
    return {
      message: 'Cette ligne est indentée avec une tabulation. Remplace la tabulation par des espaces.',
      ligne: premier?.line,
      colonne: premier?.col,
    };
  }

  if (err.code === 'MISSING_CHAR' && /quote/i.test(err.message)) {
    const ouverture = ouvertureGuillemet(source, err.pos?.[0] ?? source.length);
    const pos = ouverture >= 0 ? ligneColonne(debuts, ouverture) : undefined;
    return {
      message: 'Guillemet non fermé. Ajoute le guillemet fermant à la fin du texte.',
      ligne: pos?.ligne ?? premier?.line,
      colonne: pos?.colonne ?? premier?.col,
    };
  }

  if (err.code === 'BAD_INDENT' && /flow sequence|end with a \]/i.test(err.message)) {
    const ouverture = ouvertureDelimiteur(source, err.pos?.[0] ?? source.length, '[', ']');
    const pos = ouverture >= 0 ? ligneColonne(debuts, ouverture) : undefined;
    return {
      message: 'Crochet non fermé. Ajoute le « ] » fermant.',
      ligne: pos?.ligne ?? premier?.line,
      colonne: pos?.colonne ?? premier?.col,
    };
  }

  if (err.code === 'BAD_INDENT' && /flow map|end with a \}/i.test(err.message)) {
    const ouverture = ouvertureDelimiteur(source, err.pos?.[0] ?? source.length, '{', '}');
    const pos = ouverture >= 0 ? ligneColonne(debuts, ouverture) : undefined;
    return {
      message: 'Accolade non fermée. Ajoute la « } » fermante.',
      ligne: pos?.ligne ?? premier?.line,
      colonne: pos?.colonne ?? premier?.col,
    };
  }

  if (err.code === 'BAD_INDENT') {
    const ligne = dernier?.line ?? premier?.line;
    return {
      message: 'Les éléments d’un même bloc commencent à la même colonne. Aligne cette ligne sur les lignes au-dessus.',
      ligne,
      colonne: ligne ? premierNonBlanc(source, ligne) : undefined,
    };
  }

  if (err.code === 'MULTILINE_IMPLICIT_KEY') {
    // `a: 1` puis `  b: 2` : la ligne à corriger est la seconde.
    const ligne = dernier?.line ?? premier?.line;
    const colonne = ligne ? premierNonBlanc(source, ligne) : undefined;
    // Un tiret de liste mal aligné (` - b` sous `  - a`) est signalé comme une
    // clé implicite : le vrai correctif est d'aligner le tiret, pas de retirer
    // l'indentation.
    const contenu = ligne ? (source.split('\n')[ligne - 1] ?? '') : '';
    if (/^\s*-\s/.test(contenu)) {
      return {
        message: 'Aligne ce tiret sur les autres éléments de la liste.',
        ligne,
        colonne,
      };
    }
    return {
      message: 'Cette ligne est indentée sous une valeur simple. Retire l’indentation pour en faire une clé du même niveau.',
      ligne,
      colonne,
    };
  }

  if (err.code === 'BLOCK_AS_IMPLICIT_KEY') {
    // `message: erreur: disque plein` : le « : » est lu comme une clé.
    return {
      message: 'Le « : » de cette valeur est lu comme une clé. Mets la valeur entre guillemets.',
      ligne: premier?.line,
      colonne: premier?.col,
    };
  }

  return {
    message: 'Ton YAML contient une erreur de syntaxe. Corrige la ligne indiquée.',
    ligne: premier?.line,
    colonne: premier?.col,
  };
}

function analyserScalaire(
  node: ParsedNode,
  debuts: number[],
  alertes: Alerte[],
  cleParente: string,
): void {
  if (!isScalar(node)) return;
  const ligne = ligneColonne(debuts, node.range?.[0] ?? 0).ligne;
  const valeur = node.value;
  const brut = node.source ?? '';

  // Entier qui perd des chiffres en JSON (au-delà de 2^53).
  if (typeof valeur === 'number' && /^[-+]?\d+$/.test(brut) && !Number.isSafeInteger(valeur)) {
    alertes.push({
      niveau: 'attention',
      titre: 'Entier trop grand',
      message: `À la ligne ${ligne}, ${brut} dépasse la précision des nombres JSON. La valeur perd des chiffres.`,
    });
  }

  // .inf et .nan deviennent null en JSON (seulement en scalaire nu).
  if (node.type === 'PLAIN' && /^[+-]?\.(inf|nan)$/i.test(brut)) {
    alertes.push({
      niveau: 'attention',
      titre: 'Valeur infinie',
      message: `À la ligne ${ligne}, ${brut} devient null en JSON.`,
    });
  }

  // Un tag local (!Ref) est ignoré par la conversion en JSON.
  if (node.tag && node.tag.startsWith('!')) {
    alertes.push({
      niveau: 'attention',
      titre: 'Tag perdu',
      message: `Le tag ${node.tag} (ligne ${ligne}) est ignoré en JSON.`,
    });
  }

  // Booléen YAML 1.1 : seuls les scalaires nus (sans guillemets) comptent.
  if (node.type === 'PLAIN' && typeof valeur === 'string' && BOOLEENS_1_1.test(valeur)) {
    const cible = cleParente ? `${cleParente}: "${valeur}"` : `"${valeur}"`;
    alertes.push({
      niveau: 'attention',
      titre: 'Attention : YAML 1.1',
      message: `À la ligne ${ligne}, ${valeur} devient un booléen en YAML 1.1. En YAML 1.2, c'est du texte. Écris « ${cible} » pour garder le texte.`,
    });
  }
}

function analyserMap(
  node: ParsedNode,
  debuts: number[],
  alertes: Alerte[],
  ancres: Set<string>,
  pile: Set<string>,
  signalerAlias: (e: ErreurLecture) => void,
): void {
  if (!isMap(node)) return;
  const lignesParCle = new Map<string, number[]>();
  for (const item of node.items) {
    if (isScalar(item.key)) {
      const cle = String(item.key.value);
      const ligne = ligneColonne(debuts, item.key.range?.[0] ?? 0).ligne;
      const lignes = lignesParCle.get(cle) ?? [];
      lignes.push(ligne);
      lignesParCle.set(cle, lignes);

      // La clé `on:` (workflows GitHub) devient un booléen en YAML 1.1.
      if (item.key.type === 'PLAIN' && BOOLEENS_1_1.test(cle)) {
        alertes.push({
          niveau: 'attention',
          titre: 'Attention : YAML 1.1',
          message: `À la ligne ${ligne}, la clé ${cle} devient un booléen en YAML 1.1. En YAML 1.2, c'est du texte. Écris « "${cle}" » pour garder le texte.`,
        });
      }

      // La clé de fusion n'est pas développée en JSON.
      if (cle === '<<') {
        alertes.push({
          niveau: 'attention',
          titre: 'Fusion ignorée',
          message: `La clé « << » (ligne ${ligne}) n'est pas fusionnée. Le JSON garde la clé littérale.`,
        });
      }
    }
  }

  // Une alerte par clé dupliquée, avec la ligne de chaque occurrence.
  for (const [cle, lignes] of lignesParCle) {
    if (lignes.length > 1) {
      alertes.push({
        niveau: 'attention',
        titre: 'Clé dupliquée',
        message: `La clé ${cle} apparaît ${apparaitTexte(lignes)}. La dernière valeur est gardée.`,
      });
    }
  }

  for (const item of node.items) {
    const cle = isScalar(item.key) ? String(item.key.value) : '';
    parcourir(item.value, debuts, alertes, ancres, pile, cle, signalerAlias);
  }
}

function parcourir(
  node: ParsedNode | null,
  debuts: number[],
  alertes: Alerte[],
  ancres: Set<string>,
  pile: Set<string>,
  cleParente: string,
  signalerAlias: (e: ErreurLecture) => void,
): void {
  if (!node) return;

  if (isAlias(node)) {
    const nom = node.source;
    const pos = ligneColonne(debuts, node.range?.[0] ?? 0);
    if (pile.has(nom)) {
      signalerAlias({
        titre: 'Alias circulaire',
        message: `L'ancre « &${nom} » se référence elle-même. Retire la référence circulaire.`,
        ligne: pos.ligne,
        colonne: pos.colonne,
      });
    } else if (!ancres.has(nom)) {
      signalerAlias({
        titre: 'Alias inconnu',
        message: `L'alias *${nom} ne renvoie à aucune ancre. Définis une ancre « &${nom} » avant lui, ou corrige le nom.`,
        ligne: pos.ligne,
        colonne: pos.colonne,
      });
    }
    return;
  }

  const ancre = node.anchor;
  if (ancre) {
    ancres.add(ancre);
    pile.add(ancre);
  }

  if (isScalar(node)) {
    analyserScalaire(node, debuts, alertes, cleParente);
  } else if (isMap(node)) {
    analyserMap(node, debuts, alertes, ancres, pile, signalerAlias);
  } else if (isSeq(node)) {
    for (const item of node.items) {
      parcourir(item, debuts, alertes, ancres, pile, '', signalerAlias);
    }
  }

  if (ancre) pile.delete(ancre);
}

export interface OptionsLecture {
  /**
   * Entiers lus en BigInt (aucune perte au-delà de 2^53) ; `1` (entier) et
   * `1.0` (flottant) restent distincts. Le JSON rendu écrit alors ces entiers
   * en texte : à réserver aux outils qui comparent des valeurs (comparateur).
   */
  entiersExacts?: boolean;
  /** Nombre maximal de documents (200 par défaut). Le visualiseur d'infra compte ses ressources lui-même. */
  maxDocuments?: number;
  /**
   * Lecture YAML 1.1, comme Kubernetes (`yes`, `on` et `0644` sont un booléen
   * et un entier). Les dates restent du texte, comme dans `kubectl`.
   */
  yaml11?: boolean;
  /** Ajoute `documents` : valeur, position des chemins et clés dupliquées de chaque document. */
  documents?: boolean;
}

export type Chemin = (string | number)[];

export interface Position {
  ligne: number;
  colonne: number;
}

export interface DocumentLu {
  valeur: unknown;
  /** Document sans contenu (`---` seul, commentaires). */
  vide: boolean;
  /** Début du contenu du document. */
  debut: Position;
  /**
   * Position du chemin le plus profond trouvé. `cle` : la clé du dernier
   * segment plutôt que sa valeur (champ inconnu).
   */
  position(chemin: Chemin, cle?: boolean): Position;
  /** Clés présentes deux fois dans un même objet. */
  doublons: { chemin: Chemin; position: Position }[];
}

function documentLu(doc: Document.Parsed, valeur: unknown, debuts: number[]): DocumentLu {
  const contenu = doc.contents as ParsedNode | null;
  const debut = ligneColonne(debuts, contenu?.range?.[0] ?? doc.range?.[0] ?? 0);
  const resoudre = (n: unknown): unknown => (isAlias(n) ? n.resolve(doc) : n);
  const position = (chemin: Chemin, cle = false): Position => {
    let noeud: unknown = contenu;
    let pos = debut;
    for (const [i, seg] of chemin.entries()) {
      noeud = resoudre(noeud);
      let suivant: unknown;
      let posCle: number | undefined;
      if (isMap(noeud)) {
        const item = noeud.items.findLast((it) => isScalar(it.key) && String(it.key.value) === String(seg));
        if (item) {
          suivant = item.value;
          posCle = (item.key as ParsedNode).range?.[0];
        }
      } else if (isSeq(noeud) && typeof seg === 'number') {
        suivant = noeud.items[seg];
      }
      if (suivant === undefined && posCle === undefined) return pos;
      const dernier = i === chemin.length - 1;
      const offset = dernier && cle && posCle !== undefined ? posCle : ((suivant as ParsedNode | null)?.range?.[0] ?? posCle);
      if (offset !== undefined) pos = ligneColonne(debuts, offset);
      noeud = suivant;
    }
    return pos;
  };
  const doublons: DocumentLu['doublons'] = [];
  const visiter = (n: unknown, chemin: Chemin, pile: Set<unknown>): void => {
    if (!n || pile.has(n) || isAlias(n)) return;
    pile.add(n);
    if (isMap(n)) {
      const vues = new Set<string>();
      for (const it of n.items) {
        const cle = isScalar(it.key) ? String(it.key.value) : null;
        if (cle !== null) {
          if (vues.has(cle)) doublons.push({ chemin: [...chemin, cle], position: ligneColonne(debuts, (it.key as ParsedNode).range?.[0] ?? 0) });
          vues.add(cle);
        }
        visiter(it.value, [...chemin, cle ?? '?'], pile);
      }
    } else if (isSeq(n)) {
      n.items.forEach((it, i) => visiter(it, [...chemin, i], pile));
    }
    pile.delete(n);
  };
  visiter(contenu, [], new Set());
  return { valeur, vide: contenu === null || (isScalar(contenu) && contenu.value === null && !contenu.source), debut, position, doublons };
}

export function lireYaml(texte: string, options: OptionsLecture = {}): LectureYaml {
  if (texte.trim() === '') {
    return { ok: true, valeur: null, json: 'null', nbDocuments: 0, alertes: [] };
  }

  const debuts = debutsDeLigne(texte);
  let docs: Document.Parsed[];
  try {
    // uniqueKeys: false évite la comparaison quadratique de la bibliothèque ;
    // les clés dupliquées sont détectées ci-dessous pendant le parcours.
    docs = parseAllDocuments(texte, {
      uniqueKeys: false,
      intAsBigInt: options.entiersExacts === true,
      ...(options.yaml11
        ? {
            version: '1.1' as const,
            customTags: (tags: Tags) => tags.filter((t) => typeof t === 'string' || t.tag !== 'tag:yaml.org,2002:timestamp'),
          }
        : {}),
    }) as Document.Parsed[];
  } catch (err) {
    return {
      ok: false,
      valeur: null,
      json: '',
      nbDocuments: 0,
      alertes: [],
      erreur: { message: err instanceof Error ? err.message : String(err) },
    };
  }

  if (docs.length > (options.maxDocuments ?? MAX_DOCUMENTS)) {
    return {
      ok: false,
      valeur: null,
      json: '',
      nbDocuments: docs.length,
      alertes: [],
      erreur: { titre: 'Trop de documents', message: 'Sépare ton YAML en fichiers de 200 documents au maximum.' },
    };
  }

  // Erreurs de syntaxe : la première (la plus parlante) devient l'erreur.
  for (const doc of docs) {
    const err = erreurPrincipale(doc.errors);
    if (err) {
      const analyse = analyserErreur(err, texte, debuts);
      return {
        ok: false,
        valeur: null,
        json: '',
        nbDocuments: docs.length,
        alertes: [],
        erreur: analyse,
      };
    }
  }

  const alertes: Alerte[] = [];
  let erreurAlias: ErreurLecture | null = null;
  const signalerAlias = (e: ErreurLecture): void => {
    if (!erreurAlias) erreurAlias = e;
  };

  // Parcours : clés dupliquées, booléens YAML 1.1, tags, grands entiers,
  // inf/nan, fusion, alias circulaires et inconnus. Les ancres et la pile de
  // circulation sont propres à chaque document.
  for (const doc of docs) {
    if (doc.contents) {
      parcourir(doc.contents, debuts, alertes, new Set<string>(), new Set<string>(), '', signalerAlias);
    }
  }
  if (erreurAlias) {
    return {
      ok: false,
      valeur: null,
      json: '',
      nbDocuments: docs.length,
      alertes,
      erreur: erreurAlias,
    };
  }

  // Conversion en valeurs JS. La bombe d'alias est refusée ici, vite : le
  // lecteur compte les entités développées, pas le nombre de références.
  let valeurs: unknown[];
  try {
    valeurs = docs.map((d) => d.toJS({ maxAliasCount: MAX_ALIAS }));
  } catch (err) {
    if (err instanceof Error && /Excessive alias count/i.test(err.message)) {
      return {
        ok: false,
        valeur: null,
        json: '',
        nbDocuments: docs.length,
        alertes,
        erreur: { titre: "Trop d'alias YAML", message: 'Réduis les références entre les ancres.' },
      };
    }
    throw err;
  }

  const valeur = valeurs.length === 1 ? valeurs[0] : valeurs;
  let json: string;
  try {
    json = options.entiersExacts
      ? JSON.stringify(valeur, (_k, v: unknown) => (typeof v === 'bigint' ? v.toString() : v), 2)
      : JSON.stringify(valeur, null, 2);
  } catch (err) {
    if (err instanceof Error && /circular/i.test(err.message)) {
      return {
        ok: false,
        valeur: null,
        json: '',
        nbDocuments: docs.length,
        alertes,
        erreur: { titre: 'Alias circulaire', message: 'Une ancre se référence elle-même. Retire la référence circulaire.' },
      };
    }
    throw err;
  }

  const documents = options.documents ? docs.map((d, i) => documentLu(d, valeurs[i], debuts)) : undefined;
  return { ok: true, valeur, json, nbDocuments: docs.length, alertes, documents };
}
