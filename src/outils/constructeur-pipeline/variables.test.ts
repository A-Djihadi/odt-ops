// Invariant transversal aux cinq cibles : une variable shell référencée dans un
// script généré est soit déclarée dans le fichier, soit fournie par la techno
// (liste explicite ci-dessous). Ce test attrape les variables « fantômes » comme
// l'IMAGE d'Azure l'était (script `$IMAGE` sans `variables: IMAGE`).
import { describe, expect, it } from 'vitest';
import { generer } from './constructeur.ts';
import { exemplePour } from './exemple.ts';
import type { Resultat } from '../../lib/types.ts';

function texteCode(resultat: Resultat): string {
  if (!resultat.ok) throw new Error(resultat.erreur?.message ?? 'échec');
  const code = resultat.sorties.find((s) => s.type === 'code');
  if (!code || code.type !== 'code') throw new Error('pas de sortie code');
  return code.texte;
}

// Variables fournies par la techno (jamais déclarées dans le fichier généré).
// Liste explicite et documentée par les docs de chaque plateforme.
const FOURNIES: Record<string, string[]> = {
  github: ['GITHUB_SHA', 'RUNNER_TEMP'],
  gitlab: ['CI_REGISTRY', 'CI_REGISTRY_USER', 'CI_REGISTRY_PASSWORD', 'CI_REGISTRY_IMAGE', 'CI_COMMIT_SHA', 'CI_COMMIT_BRANCH', 'CI_DEFAULT_BRANCH', 'CI_PIPELINE_SOURCE'],
  azure: ['BUILD_SOURCEVERSION', 'PIPELINE_WORKSPACE'],
  jenkins: ['GIT_COMMIT'],
  'jenkins-shared-library': ['GIT_COMMIT'],
};

// Variables toujours présentes dans un shell POSIX.
const SHELL = new Set(['PWD']);

// `$NOM` dans les scripts shell. Exclut `$(...)` (substitution de commande,
// macros Azure) et `${{ ... }}` (expressions GitHub) car la parenthèse ou
// l'accolade suit immédiatement le dollar, jamais une lettre.
function variablesShell(texte: string): Set<string> {
  const vues = new Set<string>();
  for (const m of texte.matchAll(/\$([A-Za-z_][A-Za-z0-9_]*)/g)) vues.add(m[1]);
  return vues;
}

// Variables déclarées dans le fichier : `environment { NOM = ... }` et
// `...Variable: 'NOM'` (Groovy), `env:`/`variables:` (YAML, en flux ou en bloc)
// et `export NOM=` (shell).
function variablesDefinies(texte: string): Set<string> {
  const def = new Set<string>();
  for (const m of texte.matchAll(/environment\s*\{([^}]*)\}/g)) {
    for (const n of m[1].matchAll(/([A-Za-z_][A-Za-z0-9_]*)\s*=/g)) def.add(n[1]);
  }
  for (const m of texte.matchAll(/[A-Za-z]*Variable:\s*'([A-Za-z_][A-Za-z0-9_]*)'/g)) def.add(m[1]);
  for (const m of texte.matchAll(/\b(?:env|variables):\s*\{([^}]*)\}/g)) {
    for (const p of m[1].split(',')) {
      const k = p.match(/([A-Za-z_][A-Za-z0-9_]*)\s*:/);
      if (k) def.add(k[1]);
    }
  }
  for (const m of texte.matchAll(/^[ \t]*(?:-\s*)?(?:env|variables):[ \t]*\n((?:[ \t]+[A-Za-z_][\w-]*:.*\n?)+)/gm)) {
    for (const ligne of m[1].split('\n')) {
      const k = ligne.match(/^[ \t]+([A-Za-z_][\w-]*):/);
      if (k) def.add(k[1]);
    }
  }
  for (const m of texte.matchAll(/export\s+([A-Za-z_][A-Za-z0-9_]*)=/g)) def.add(m[1]);
  return def;
}

describe('constructeur-pipeline : variables shell définies', () => {
  it('toute variable shell utilisée est déclarée ou fournie par la techno (cinq cibles)', () => {
    for (const cible of ['github', 'gitlab', 'azure', 'jenkins', 'jenkins-shared-library']) {
      const r = generer(exemplePour('node'), cible);
      expect(r.ok, `${cible}: ${r.ok ? '' : r.erreur?.message}`).toBe(true);
      const texte = texteCode(r);
      const utilisees = variablesShell(texte);
      const definies = variablesDefinies(texte);
      const fournies = new Set(FOURNIES[cible]);
      const nonDeclarees = [...utilisees]
        .filter((v) => !definies.has(v) && !fournies.has(v) && !SHELL.has(v))
        .sort();
      expect(nonDeclarees, `${cible}: variables shell utilisées sans déclaration ni fourniture`).toEqual([]);
    }
  });
});
