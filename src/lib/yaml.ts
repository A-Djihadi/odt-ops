// Lecture YAML commune aux outils du lot 2 (ticket 14, ADR-0011). Un seul
// chemin d'analyse pour le validateur, le comparateur et le visualiseur :
// multi-documents, limite d'alias (100), positions en ligne/colonne sur le
// fichier entier, clés dupliquées, et une erreur d'indentation qui pointe le
// premier caractère non blanc de la ligne fautive.
import { parseAllDocuments, isMap, isScalar, isSeq } from 'yaml';
import type { Document, ParsedNode } from 'yaml';
import type { Alerte } from './types.ts';

const MAX_ALIAS = 100;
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
}

function ligneDepuisOffset(source: string, offset: number): number {
  let ligne = 1;
  for (let i = 0; i < offset && i < source.length; i++) {
    if (source[i] === '\n') ligne += 1;
  }
  return ligne;
}

// Colonne du premier caractère non blanc de la ligne 1-indexée donnée.
function premierNonBlanc(source: string, ligne: number): number {
  const lignes = source.split('\n');
  const contenu = lignes[ligne - 1] ?? '';
  return contenu.search(/\S/) + 1; // search renvoie -1 si rien → colonne 0
}

// Clé d'un item de mapping, en texte (échappe les quotes simples éventuelles).
function cleDe(node: ParsedNode | null): string {
  return isScalar(node) ? String(node.value) : '';
}

function collecterBooleens1_1(
  node: ParsedNode,
  source: string,
  sortie: { cle: string; valeur: string; ligne: number }[],
): void {
  if (isMap(node)) {
    for (const item of node.items) {
      const cle = cleDe(item.key);
      if (isScalar(item.value)) {
        const v = item.value.value;
        if (typeof v === 'string' && BOOLEENS_1_1.test(v)) {
          const debut = item.value.range?.[0] ?? 0;
          sortie.push({ cle, valeur: v, ligne: ligneDepuisOffset(source, debut) });
        }
      } else if (item.value) {
        collecterBooleens1_1(item.value, source, sortie);
      }
    }
  } else if (isSeq(node)) {
    for (const item of node.items) {
      if (isScalar(item)) {
        const v = item.value;
        if (typeof v === 'string' && BOOLEENS_1_1.test(v)) {
          const debut = item.range?.[0] ?? 0;
          sortie.push({ cle: '', valeur: v, ligne: ligneDepuisOffset(source, debut) });
        }
      } else if (item) {
        collecterBooleens1_1(item, source, sortie);
      }
    }
  }
}

export function lireYaml(texte: string): LectureYaml {
  if (texte.trim() === '') {
    return { ok: true, valeur: null, json: 'null', nbDocuments: 0, alertes: [] };
  }

  let docs: Document.Parsed[];
  try {
    docs = parseAllDocuments(texte);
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

  if (docs.length > MAX_DOCUMENTS) {
    return {
      ok: false,
      valeur: null,
      json: '',
      nbDocuments: docs.length,
      alertes: [],
      erreur: { titre: 'Trop de documents', message: 'Sépare ton YAML en fichiers de 200 documents au maximum.' },
    };
  }

  const alertes: Alerte[] = [];

  // Erreurs et avertissements de chaque document. Une clé dupliquée est une
  // alerte (le lecteur garde la dernière valeur), tout le reste est fatal.
  for (const doc of docs) {
    for (const err of doc.errors) {
      const position = err.linePos?.[err.linePos.length - 1];
      const ligne = position?.line ?? err.linePos?.[0]?.line;
      if (err.code === 'DUPLICATE_KEY') {
        const colonne = position?.col ?? 1;
        const cle = cleDupliquee(texte, ligne ?? 0);
        alertes.push({
          niveau: 'attention',
          titre: 'Clé dupliquée',
          message: `La clé ${cle} apparaît deux fois. Renomme ou retire la deuxième occurrence.`,
        });
      } else {
        // Une erreur d'indentation pointe le premier caractère non blanc.
        const estIndentation = err.code === 'BAD_INDENT' || err.code === 'TAB_AS_INDENT';
        const colonne = estIndentation && ligne ? premierNonBlanc(texte, ligne) : (position?.col ?? err.linePos?.[0]?.col ?? 1);
        return {
          ok: false,
          valeur: null,
          json: '',
          nbDocuments: docs.length,
          alertes,
          erreur: {
            message: messageErreur(err.code),
            ligne,
            colonne,
          },
        };
      }
    }
  }

  // Conversion en valeurs JS. La bombe d'alias est refusée ici, vite, sans
  // développer les nœuds (le lecteur compte les références, pas les valeurs).
  let valeurs: unknown[];
  try {
    valeurs = docs.map((d) => d.toJS({ maxAliasCount: MAX_ALIAS }));
  } catch (err) {
    if (err instanceof Error && /alias/i.test(err.message)) {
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
  const json = JSON.stringify(valeur, null, 2);

  // Booléens YAML 1.1 : alerte sans casser la conversion.
  const bool1_1: { cle: string; valeur: string; ligne: number }[] = [];
  for (const doc of docs) {
    if (doc.contents) collecterBooleens1_1(doc.contents, texte, bool1_1);
  }
  for (const b of bool1_1) {
    const cible = b.cle ? `${b.cle}: "${b.valeur}"` : `"${b.valeur}"`;
    alertes.push({
      niveau: 'attention',
      titre: 'Attention : YAML 1.1',
      message: `À la ligne ${b.ligne}, ${b.valeur} devient un booléen en YAML 1.1. En YAML 1.2, c'est du texte. Écris « ${cible} » pour garder le texte.`,
    });
  }

  return { ok: true, valeur, json, nbDocuments: docs.length, alertes };
}

// Clé dupliquée : relit la ligne fautive pour nommer la clé dans le message.
function cleDupliquee(source: string, ligne: number): string {
  const contenu = source.split('\n')[ligne - 1] ?? '';
  const m = contenu.match(/^\s*([^:#][^:]*):/);
  return (m?.[1] ?? '?').trim();
}

function messageErreur(code: string): string {
  switch (code) {
    case 'BAD_INDENT':
    case 'TAB_AS_INDENT':
      return 'Les éléments d’un même bloc commencent à la même colonne. Ajoute une espace pour aligner cette ligne sur les lignes au-dessus.';
    default:
      return 'Ton YAML contient une erreur de syntaxe. Corrige la ligne indiquée.';
  }
}
