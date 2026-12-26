import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import { generer } from './constructeur.ts';
import { exemplePour } from './exemple.ts';
import type { Resultat } from '../../lib/types.ts';

const ici = dirname(fileURLToPath(import.meta.url));
const racine = resolve(ici, '../../..');

function lireReference(fichier: string): string {
  return readFileSync(resolve(racine, 'docs/references', fichier), 'utf8');
}

function yaml(code: string): unknown {
  return parse(code);
}

function texteCode(resultat: Resultat): string {
  if (!resultat.ok) throw new Error(resultat.erreur?.message ?? 'échec');
  const code = resultat.sorties.find((s) => s.type === 'code');
  if (!code || code.type !== 'code') throw new Error('pas de sortie code');
  return code.texte;
}

// Le schéma de l'extension VS Code de Microsoft (service-schema.json), copié à
// une date connue (v1.261.1). Il accepte les trois modèles après lecture YAML.
const schema = JSON.parse(readFileSync(resolve(racine, 'data/catalogue/azure-schema.json'), 'utf8')) as object;
const ajv = new Ajv({ strict: false, allErrors: true });

function validerSchema(code: string): { valide: boolean; erreurs: string } {
  const donnees = yaml(code);
  const verifier = ajv.compile(schema);
  // L'extension VS Code valide les scalaires YAML comme du texte : les booléens
  // et les nombres sont des chaînes (le schéma définit `boolean` par « true »/
  // « false », `fetchDepth` par `$ref: string`…). On mime ce comportement.
  const ok = verifier(stringifierScalaires(donnees));
  return { valide: ok, erreurs: (verifier.errors ?? []).map((e) => `${e.instancePath} ${e.message}`).join(' ; ') };
}

function stringifierScalaires(valeur: unknown): unknown {
  if (typeof valeur === 'number' || typeof valeur === 'boolean') return String(valeur);
  if (valeur === null) return '';
  if (Array.isArray(valeur)) return valeur.map(stringifierScalaires);
  if (typeof valeur === 'object') {
    const resultat: Record<string, unknown> = {};
    for (const [cle, v] of Object.entries(valeur as Record<string, unknown>)) resultat[cle] = stringifierScalaires(v);
    return resultat;
  }
  return valeur;
}

describe('constructeur-pipeline : Azure Pipelines', () => {
  it('le modèle Node reproduit docs/references/pipeline.azure.yml', () => {
    const r = generer(exemplePour('node'), 'azure');
    expect(r.ok).toBe(true);
    expect(yaml(texteCode(r))).toEqual(yaml(lireReference('pipeline.azure.yml')));
  });

  it('le modèle Python reproduit docs/references/pipeline.azure.python.yml', () => {
    const r = generer(exemplePour('python'), 'azure');
    expect(r.ok).toBe(true);
    expect(yaml(texteCode(r))).toEqual(yaml(lireReference('pipeline.azure.python.yml')));
  });

  it('le modèle Java reproduit docs/references/pipeline.azure.java.yml', () => {
    const r = generer(exemplePour('java'), 'azure');
    expect(r.ok).toBe(true);
    expect(yaml(texteCode(r))).toEqual(yaml(lireReference('pipeline.azure.java.yml')));
  });

  it('le schéma de l’extension Microsoft accepte chaque modèle', { timeout: 30000 }, () => {
    for (const langage of ['node', 'python', 'java'] as const) {
      const r = generer(exemplePour(langage), 'azure');
      expect(r.ok).toBe(true);
      const { valide, erreurs } = validerSchema(texteCode(r));
      expect(valide, `${langage} : ${erreurs}`).toBe(true);
    }
  });

  it('approbation : un job `pool: server` de ManualValidation, puis le déploiement qui en dépend', () => {
    const r = generer(exemplePour('node'), 'azure');
    expect(r.ok).toBe(true);
    const stages = (yaml(texteCode(r)) as { stages: Record<string, unknown>[] }).stages;
    const deploy = stages.find((s) => s.stage === 'deploy')!;
    const jobs = deploy.jobs as { job: string; pool?: unknown; dependsOn?: string[]; steps: Record<string, unknown>[] }[];
    const approve = jobs.find((j) => j.job === 'approve')!;
    expect(approve.pool).toBe('server');
    expect(approve.steps[0]).toMatchObject({ task: 'ManualValidation@1' });
    const jobDeploy = jobs.find((j) => j.job === 'deploy')!;
    expect(jobDeploy.dependsOn).toEqual(['approve']);
  });

  it('dépendances entre étapes exactes, et la condition d’image saute les étapes suivantes', () => {
    const r = generer(exemplePour('node'), 'azure');
    expect(r.ok).toBe(true);
    const stages = (yaml(texteCode(r)) as { stages: { stage: string; dependsOn: string[]; condition?: string; jobs: { job: string; dependsOn?: string[] }[] }[] }).stages;
    const parNom = Object.fromEntries(stages.map((s) => [s.stage, s]));
    expect(parNom.verify.dependsOn).toEqual([]);
    expect(parNom.security.dependsOn).toEqual(['verify']);
    expect(parNom.build.dependsOn).toEqual(['security']);
    expect(parNom.image.dependsOn).toEqual(['build']);
    expect(parNom.image.condition).toContain("Build.SourceBranch");
    expect(parNom.image.condition).toContain("refs/heads/main");
    expect(parNom.deploy.dependsOn).toEqual(['image']);
    // Le job de déploiement suit l'approbation, pas une autre étape.
    const jobs = parNom.deploy.jobs as { job: string; dependsOn?: string[] }[];
    expect(jobs.find((j) => j.job === 'deploy')?.dependsOn).toEqual(['approve']);
  });
});
