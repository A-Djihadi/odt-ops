import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generer } from './constructeur.ts';
import { exemplePour } from './exemple.ts';
import { appliquer } from './appliquer.ts';
import { echapperGroovy } from './cibles/jenkins.ts';
import type { Pipeline } from './modele.ts';
import type { Resultat } from '../../lib/types.ts';

const ici = dirname(fileURLToPath(import.meta.url));
const racine = resolve(ici, '../../..');

function lireReference(): string {
  return readFileSync(resolve(racine, 'docs/references/pipeline.Jenkinsfile'), 'utf8');
}

// Comparaison ligne à ligne, sans les lignes de commentaire.
function sansCommentaires(texte: string): string {
  return texte
    .split('\n')
    .filter((l) => !l.trimStart().startsWith('//'))
    .join('\n');
}

// Un pipeline minimal d'une seule étape portant un unique gate, pour vérifier
// les commandes des gates qui ne figurent pas dans le modèle d'exemple.
function pipelineAvecGate(bloc: string): Pipeline {
  return {
    projet: { langage: 'node', version: '24', branche: 'main' },
    etapes: [{ id: 'security', titre: 'Sécurité', jobs: [{ id: bloc, titre: bloc, blocs: [{ id: `${bloc}-gate`, bloc, options: {} }] }] }],
  };
}

function texteCode(resultat: Resultat): string {
  if (!resultat.ok) throw new Error(resultat.erreur?.message ?? 'échec');
  const code = resultat.sorties.find((s) => s.type === 'code');
  if (!code || code.type !== 'code') throw new Error('pas de sortie code');
  return code.texte;
}

describe('constructeur-pipeline : Jenkins', () => {
  it('le modèle Node reproduit docs/references/pipeline.Jenkinsfile (sans les commentaires)', () => {
    const r = generer(exemplePour('node'), 'jenkins');
    expect(r.ok).toBe(true);
    expect(sansCommentaires(texteCode(r))).toBe(sansCommentaires(lireReference()));
  });

  it('la matrice devient une branche parallel par version, jamais matrix dans parallel', () => {
    const r = generer(exemplePour('node'), 'jenkins');
    expect(r.ok).toBe(true);
    const texte = texteCode(r);
    expect(texte).toContain("stage('Tests (24)')");
    expect(texte).toContain("stage('Tests (26)')");
    expect(texte).not.toContain('matrix');
  });

  it('la shared library donne vars/<id>.groovy en camelCase et un Jenkinsfile @Library', () => {
    const r = generer(exemplePour('node'), 'jenkins-shared-library');
    expect(r.ok).toBe(true);
    const sorties = r.ok ? r.sorties : [];
    const groovy = sorties.find((s) => s.type === 'code' && s.fichier === 'vars/mySharedLibrary.groovy');
    const appel = sorties.find((s) => s.type === 'code' && s.fichier === 'Jenkinsfile');
    expect(groovy).toBeDefined();
    expect(appel).toBeDefined();
    const texteGroovy = (groovy as { texte: string }).texte;
    expect(texteGroovy).toContain('def call(Map params = [:]) {');
    expect(texteGroovy).toContain('pipeline {');
    const texteAppel = (appel as { texte: string }).texte;
    // Le nom de la bibliothèque garde ses tirets, l'appel porte l'identifiant camelCase.
    expect(texteAppel).toContain("@Library('my-shared-library@main') _");
    expect(texteAppel).toContain('mySharedLibrary()');
    expect(texteAppel).not.toContain('my-shared-library()');
  });

  it("apostrophe et $ dans une commande : échappés en Groovy ; retour à la ligne : triples apostrophes", () => {
    // Commande d'une ligne : apostrophe et dollar neutralisés.
    const m: Pipeline = JSON.parse(JSON.stringify(exemplePour('node'))) as Pipeline;
    const lint = m.etapes.find((e) => e.id === 'verify')!.jobs.find((j) => j.id === 'lint')!;
    const poseLint = lint.blocs.find((b) => b.bloc === 'lint')!;
    poseLint.options.commande = "echo l'argent $HOME";
    const r = generer(m, 'jenkins');
    expect(r.ok).toBe(true);
    const texte = texteCode(r);
    expect(texte).toContain("sh 'echo l\\'argent \\$HOME'");

    // Commande multi-lignes : triples apostrophes, le retour à la ligne reste.
    poseLint.options.commande = 'echo un\necho deux';
    const r2 = generer(m, 'jenkins');
    expect(r2.ok).toBe(true);
    const texte2 = texteCode(r2);
    expect(texte2).toContain("'''echo un");
    expect(texte2).toContain("echo deux'''");
  });

  it('echapperGroovy neutralise antislash, apostrophe et dollar', () => {
    expect(echapperGroovy("a'b$c\\d")).toBe("a\\'b\\$c\\\\d");
  });

  it('l’approbation est conditionnée à la branche avant l’input (beforeInput)', () => {
    const r = generer(exemplePour('node'), 'jenkins');
    expect(r.ok).toBe(true);
    expect(texteCode(r)).toContain("when { beforeInput true; branch 'main' }");
  });

  it('Trivy écrit son cache dans .trivycache, lisible par l’utilisateur Jenkins', () => {
    const r = generer(exemplePour('node'), 'jenkins');
    expect(r.ok).toBe(true);
    expect(texteCode(r)).toContain('trivy --cache-dir .trivycache fs --scanners vuln,misconfig --severity HIGH,CRITICAL --exit-code 1 .');
  });

  it('les gates Semgrep et Hadolint reprennent les commandes de l’ancienne référence', () => {
    const semgrep = generer(pipelineAvecGate('semgrep'), 'jenkins');
    expect(semgrep.ok).toBe(true);
    expect(texteCode(semgrep)).toContain('semgrep scan --config p/default --error --metrics=off .');
    expect(texteCode(semgrep)).toContain('environment { HOME = "${WORKSPACE}" }');
    const hadolint = generer(pipelineAvecGate('hadolint'), 'jenkins');
    expect(hadolint.ok).toBe(true);
    expect(texteCode(hadolint)).toContain('hadolint Dockerfile');
  });
});
