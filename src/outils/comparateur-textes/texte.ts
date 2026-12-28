// Comparaison ligne à ligne et mot à mot (ticket 9). Le texte est d'abord
// ramené à des lignes sans fin de ligne : les CRLF, la marque BOM et le retour
// final sont signalés à part, au lieu de rendre chaque ligne « différente ».
import { decouperMots, differencier } from '../../lib/diff.ts';
import type { Alerte, LigneDiff, LigneMots } from '../../lib/types.ts';

// Lignes modifiées affichées par vue : au-delà, la page reste fluide et la
// suite est annoncée.
export const MAX_AFFICHAGE = 1000;

const COTES = { avant: 'Avant', apres: 'Après' } as const;

interface Preparation {
  lignes: string[];
  bom: boolean;
  fins: 'CRLF' | 'LF' | 'CR' | 'mixte' | 'aucune';
  retourFinal: boolean;
}

function preparer(texte: string): Preparation {
  const bom = texte.startsWith('\uFEFF');
  const corps = bom ? texte.slice(1) : texte;
  const crlf = (corps.match(/\r\n/g) ?? []).length;
  const lf = (corps.match(/\n/g) ?? []).length - crlf;
  const cr = (corps.match(/\r(?!\n)/g) ?? []).length;
  const sortes = [crlf > 0, lf > 0, cr > 0].filter(Boolean).length;
  const fins = sortes === 0 ? 'aucune' : sortes > 1 ? 'mixte' : crlf ? 'CRLF' : lf ? 'LF' : 'CR';
  const lignes = corps.split(/\r\n|\n|\r/);
  const retourFinal = lignes.length > 1 && lignes[lignes.length - 1] === '';
  if (retourFinal) lignes.pop();
  return { lignes, bom, fins, retourFinal };
}

const NOM_FINS: Record<Preparation['fins'], string> = {
  CRLF: 'CRLF',
  LF: 'LF',
  CR: 'CR',
  mixte: 'CRLF et LF mêlés',
  aucune: 'une seule ligne',
};

// Espaces et tabulations de fin de ligne rendus visibles (« · ») : sans eux,
// deux lignes qui ne diffèrent que par un espace s'affichent pareil.
export function montrerFin(ligne: string): string {
  return ligne.replace(/[ \t]+$/, (m) => '·'.repeat(m.length));
}

const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

export interface ComparaisonTexte {
  lignes: LigneDiff[];
  mots: LigneMots[];
  masquees: number;
  alertes: Alerte[];
}

export function comparerTextes(avant: string, apres: string): ComparaisonTexte {
  const a = preparer(avant);
  const b = preparer(apres);
  const alertes: Alerte[] = [];

  if (a.bom !== b.bom) {
    const [avec, sans] = a.bom ? [COTES.avant, COTES.apres] : [COTES.apres, COTES.avant];
    alertes.push({
      niveau: 'attention',
      titre: 'Marque BOM',
      message: `${avec} commence par une marque BOM (U+FEFF), invisible. ${sans} non.`,
    });
  }
  const finsConnues = a.fins !== 'aucune' && b.fins !== 'aucune';
  if (finsConnues && a.fins !== b.fins) {
    alertes.push({
      niveau: 'attention',
      titre: 'Fins de ligne différentes',
      message: `Avant : ${NOM_FINS[a.fins]}. Après : ${NOM_FINS[b.fins]}.`,
    });
  }
  if (a.retourFinal !== b.retourFinal) {
    const [avec, sans] = a.retourFinal ? [COTES.avant, COTES.apres] : [COTES.apres, COTES.avant];
    alertes.push({
      niveau: 'info',
      titre: 'Retour final',
      message: `${avec} se termine par un retour à la ligne. ${sans} non.`,
    });
  }

  const ops = differencier(a.lignes, b.lignes);
  const lignes: LigneDiff[] = [];
  const mots: LigneMots[] = [];
  let total = 0;
  let espaces = 0;
  let accents = 0;

  let k = 0;
  while (k < ops.length) {
    if (ops[k].type === 'egal') {
      k++;
      continue;
    }
    const retraits: number[] = [];
    const ajouts: number[] = [];
    while (k < ops.length && ops[k].type !== 'egal') {
      const op = ops[k++];
      if (op.type === 'retrait') retraits.push(op.a!);
      else ajouts.push(op.b!);
    }
    total += retraits.length + ajouts.length;

    // Paires retrait/ajout : causes invisibles comptées une fois.
    const paires = Math.min(retraits.length, ajouts.length);
    for (let p = 0; p < paires; p++) {
      const la = a.lignes[retraits[p]];
      const lb = b.lignes[ajouts[p]];
      if (la.trimEnd() === lb.trimEnd()) espaces++;
      else if (la.normalize('NFC') === lb.normalize('NFC')) accents++;
    }

    for (const i of retraits) {
      if (lignes.length < MAX_AFFICHAGE) lignes.push({ signe: '−', numero: i + 1, texte: montrerFin(a.lignes[i]) });
    }
    for (const j of ajouts) {
      if (lignes.length < MAX_AFFICHAGE) lignes.push({ signe: '+', numero: j + 1, texte: montrerFin(b.lignes[j]) });
    }

    for (let p = 0; p < Math.max(retraits.length, ajouts.length) && mots.length < MAX_AFFICHAGE; p++) {
      if (p < paires) {
        mots.push({ numero: ajouts[p] + 1, morceaux: motsChanges(a.lignes[retraits[p]], b.lignes[ajouts[p]]) });
      } else if (p < retraits.length) {
        mots.push({ numero: retraits[p] + 1, signe: '−', morceaux: [{ texte: montrerFin(a.lignes[retraits[p]]), marque: 'retrait' }] });
      } else {
        mots.push({ numero: ajouts[p] + 1, signe: '+', morceaux: [{ texte: montrerFin(b.lignes[ajouts[p]]), marque: 'ajout' }] });
      }
    }
  }

  if (espaces > 0) {
    alertes.push({
      niveau: 'info',
      titre: 'Espaces en fin de ligne',
      message: `${pluriel(espaces, 'ligne ne diffère', 'lignes ne diffèrent')} que par des espaces en fin de ligne, notés « · ».`,
    });
  }
  if (accents > 0) {
    alertes.push({
      niveau: 'attention',
      titre: 'Accents encodés différemment',
      message: `${pluriel(accents, 'ligne s’affiche', 'lignes s’affichent')} pareil des deux côtés, mais un accent y est composé d’un côté et décomposé de l’autre (Unicode NFC et NFD).`,
    });
  }

  return { lignes, mots, masquees: Math.max(0, total - lignes.length), alertes };
}

// Mots d'une ligne modifiée : les morceaux égaux restent du texte, les
// morceaux retirés et ajoutés sont marqués. Un morceau marqué fait seulement
// d'espaces devient « · » pour rester visible.
function motsChanges(avant: string, apres: string): LigneMots['morceaux'] {
  const x = decouperMots(avant);
  const y = decouperMots(apres);
  const morceaux: LigneMots['morceaux'] = [];
  const pousser = (texte: string, marque?: 'ajout' | 'retrait') => {
    const dernier = morceaux[morceaux.length - 1];
    if (dernier && dernier.marque === marque) dernier.texte += texte;
    else morceaux.push(marque ? { texte, marque } : { texte });
  };
  // Dans un bloc modifié, tous les retraits passent avant les ajouts.
  let retraits = '';
  let ajouts = '';
  const vider = () => {
    if (retraits) pousser(retraits, 'retrait');
    if (ajouts) pousser(ajouts, 'ajout');
    retraits = '';
    ajouts = '';
  };
  for (const op of differencier(x, y)) {
    if (op.type === 'egal') {
      vider();
      pousser(x[op.a!]);
    } else if (op.type === 'retrait') retraits += x[op.a!];
    else ajouts += y[op.b!];
  }
  vider();
  for (const m of morceaux) {
    if (m.marque && /^\s+$/.test(m.texte)) m.texte = '·'.repeat(m.texte.length);
  }
  return morceaux;
}
