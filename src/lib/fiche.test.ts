import { describe, expect, it } from 'vitest';
import { decouperCode, sansAccentsGraves, parserFiche } from './fiche.ts';

// Finitions du constructeur (ticket 14, point 8) : les accents graves d'une
// fiche deviennent du <code> (jamais du HTML libre), du texte simple dans le
// JSON-LD, et la question camelCase n'existe que sur les cibles Jenkins.

describe('decouperCode / sansAccentsGraves', () => {
  it('découpe les passages entre accents graves en segments de code', () => {
    const segments = decouperCode('Tiret : `my-shared-library()` serait refusé.');
    expect(segments).toEqual([
      { texte: 'Tiret : ', code: false },
      { texte: 'my-shared-library()', code: true },
      { texte: ' serait refusé.', code: false },
    ]);
  });

  it('retire les accents graves pour le texte simple (JSON-LD)', () => {
    expect(sansAccentsGraves('`my-shared-library()` et `vars/`')).toBe('my-shared-library() et vars/');
  });
});

describe('parserFiche avec cible', () => {
  const contenu =
    'Une définition.\n\n## FAQ\n\n### Question générale\nRéponse générale.\n\n### [jenkins, jenkins-shared-library] Question Jenkins\nRéponse Jenkins.\n';

  it('ne garde la question réservée que pour ses cibles', () => {
    const github = parserFiche(contenu, 'github');
    expect(github.faq.map((q) => q.question)).toEqual(['Question générale']);

    const jenkins = parserFiche(contenu, 'jenkins');
    expect(jenkins.faq.map((q) => q.question)).toEqual(['Question générale', 'Question Jenkins']);
  });

  it('sans cible, toutes les questions restent (llms.txt, outils classiques)', () => {
    expect(parserFiche(contenu).faq).toHaveLength(2);
  });

  it('n’expose pas le marqueur de cible dans la question affichée', () => {
    const jenkins = parserFiche(contenu, 'jenkins');
    expect(jenkins.faq[1].question).toBe('Question Jenkins');
  });
});
