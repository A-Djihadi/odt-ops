// Lecture de la fiche en français d'un outil (fiche.fr.md). Convention :
// - définition : paragraphes avant le premier titre « ## » ;
// - FAQ : titres « ### Question » suivis de leur réponse ;
// - Sources : tout ce qui suit « ## Sources », en liste markdown.
export interface EntreeFaq {
  question: string;
  reponse: string;
  /** Cibles concernées (ex. ['jenkins', 'jenkins-shared-library']) ; absente = partout. */
  cibles?: string[];
}
export interface Source {
  texte: string;
  url?: string;
}
export interface Fiche {
  definition: string;
  faq: EntreeFaq[];
  sources: Source[];
}

export function parserFiche(contenu: string, cible?: string): Fiche {
  const lignes = contenu.split('\n');
  const definition: string[] = [];
  const faq: EntreeFaq[] = [];
  const sources: Source[] = [];
  let section: 'definition' | 'faq' | 'sources' = 'definition';
  let courant: EntreeFaq | null = null;

  for (const ligne of lignes) {
    if (ligne.startsWith('## Sources')) {
      section = 'sources';
      continue;
    }
    if (ligne.startsWith('## FAQ')) {
      section = 'faq';
      continue;
    }
    if (ligne.startsWith('## ')) continue;

    if (section === 'definition') {
      definition.push(ligne);
    } else if (section === 'faq') {
      // Une question peut être réservée à des cibles : « ### [jenkins] … ».
      const m = ligne.match(/^###\s+(?:\[([^\]]+)\]\s*)?(.+)$/);
      if (m) {
        const question = (m[2] ?? '').trim();
        const cibles = m[1] ? m[1].split(',').map((s) => s.trim()) : undefined;
        if (cible && cibles && !cibles.includes(cible)) {
          courant = null;
          continue;
        }
        courant = { question, reponse: '', cibles };
        faq.push(courant);
      } else if (courant && ligne.trim()) {
        courant.reponse += (courant.reponse ? ' ' : '') + ligne.trim();
      }
    } else if (section === 'sources') {
      const t = ligne.trim();
      if (t.startsWith('- ')) {
        const md = t.slice(2).trim();
        const lm = md.match(/^\[(.+)\]\((.+)\)\s*(?:—\s*(.*))?$/);
        if (lm) {
          sources.push({ texte: lm[1], url: lm[2] });
        } else {
          sources.push({ texte: md });
        }
      }
    }
  }

  return { definition: definition.join('\n').trim(), faq, sources };
}

export function compterMots(texte: string): number {
  return texte.split(/\s+/).filter(Boolean).length;
}

// Segment d'un texte : les passages entre accents graves deviennent du code
// (rendu en <code> par TexteCode.astro), le reste reste du texte.
export interface SegmentTexte {
  texte: string;
  code: boolean;
}

export function decouperCode(texte: string): SegmentTexte[] {
  const segments: SegmentTexte[] = [];
  const parties = texte.split('`');
  for (let i = 0; i < parties.length; i++) {
    if (parties[i] === '') continue;
    segments.push({ texte: parties[i], code: i % 2 === 1 });
  }
  return segments;
}

// Texte sans accent grave : pour les données structurées (JSON-LD), qui ne
// portent jamais de balisage.
export function sansAccentsGraves(texte: string): string {
  return texte.replaceAll('`', '');
}
