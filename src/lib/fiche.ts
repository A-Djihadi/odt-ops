// Lecture de la fiche en français d'un outil (fiche.fr.md). Convention :
// - définition : paragraphes avant le premier titre « ## » ;
// - FAQ : titres « ### Question » suivis de leur réponse ;
// - Sources : tout ce qui suit « ## Sources », en liste markdown.
export interface EntreeFaq {
  question: string;
  reponse: string;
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

export function parserFiche(contenu: string): Fiche {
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
      const m = ligne.match(/^###\s+(.+)$/);
      if (m) {
        courant = { question: m[1].trim(), reponse: '' };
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
