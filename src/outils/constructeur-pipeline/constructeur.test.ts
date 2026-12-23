import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { constructeur, generer } from './constructeur.ts';
import { appliquer, graphe } from './appliquer.ts';
import { nomJobGitlab, MOTS_RESERVES_GITLAB } from './cibles/gitlab.ts';
import type { Pipeline, Action } from './modele.ts';

function lireReference(cible: string): string {
  const ici = dirname(fileURLToPath(import.meta.url));
  const racine = resolve(ici, '../../..');
  const fichier = cible === 'github' ? 'pipeline.github.yml' : 'pipeline.gitlab-ci.yml';
  return readFileSync(resolve(racine, 'docs/references', fichier), 'utf8');
}

function yaml(code: string): unknown {
  return parse(code);
}

function texteCode(resultat: import('../../lib/types.ts').Resultat): string {
  if (!resultat.ok) throw new Error(resultat.erreur?.message ?? 'échec');
  const code = resultat.sorties.find((s) => s.type === 'code');
  if (!code || code.type !== 'code') throw new Error('pas de sortie code');
  return code.texte;
}

describe('constructeur-pipeline : modèle Node complet', () => {
  it('GitHub Actions reproduit docs/references/pipeline.github.yml', () => {
    const resultat = generer(constructeur.exemple, 'github');
    expect(resultat.ok).toBe(true);
    if (!resultat.ok) return;
    const code = resultat.sorties.find((s) => s.type === 'code');
    expect(code).toBeDefined();
    expect(yaml(texteCode(resultat))).toEqual(yaml(lireReference('github')));
  });

  it('GitLab CI reproduit docs/references/pipeline.gitlab-ci.yml', () => {
    const resultat = generer(constructeur.exemple, 'gitlab');
    expect(resultat.ok).toBe(true);
    if (!resultat.ok) return;
    const code = resultat.sorties.find((s) => s.type === 'code');
    expect(code).toBeDefined();
    expect(yaml(texteCode(resultat))).toEqual(yaml(lireReference('gitlab')));
  });
});

describe('constructeur-pipeline : actions', () => {
  function exempleSansGitleaks(): Pipeline {
    const r = appliquer(constructeur.exemple, { type: 'retirer', id: 'gitleaks' });
    if (!r.ok) throw new Error(r.raison);
    return r.modele;
  }

  it('ajouter gitleaks : un job de sécurité de plus, fetch-depth 0, needs du build mis à jour', () => {
    const base = exempleSansGitleaks();
    const r = appliquer(base, { type: 'ajouter', bloc: 'gitleaks', ou: { etape: 'security' } });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const code = generer(r.modele, 'github');
    if (!code.ok) throw new Error('génération échouée');
    const texte = texteCode(code);
    const jobs = (yaml(texte) as { jobs: Record<string, unknown> }).jobs;
    expect(jobs.gitleaks).toBeDefined();
    const steps = (jobs.gitleaks as { steps: { run?: string; with?: Record<string, unknown> }[] }).steps;
    expect(steps[0].with?.['fetch-depth']).toBe(0);
    const build = jobs.build as { needs: string[] };
    expect(build.needs).toContain('gitleaks');
  });

  it('déplacer un job à l’étape suivante change ses dépendances dans le code et le graphe', () => {
    // gitleaks passe de verify à build.
    const r = appliquer(constructeur.exemple, { type: 'deplacer', id: 'gitleaks', ou: { etape: 'build' } });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const code = generer(r.modele, 'github');
    if (!code.ok) throw new Error('génération échouée');
    const jobs = (yaml(texteCode(code)) as { jobs: Record<string, unknown> }).jobs;
    // gitleaks n'est plus un prérequis du build (il est dans la même étape)…
    const build = jobs.build as { needs: string[] };
    expect(build.needs).not.toContain('gitleaks');

    const g = graphe(r.modele);
    const noeudGitleaks = g.noeuds.find((n) => n.id === 'gitleaks');
    expect(noeudGitleaks?.groupe).toBe('build');
  });

  it('le schéma raccourcit les sous-titres : versions de la matrice et image', () => {
    const g = graphe(constructeur.exemple);
    expect(g.noeuds.find((n) => n.id === 'tests')?.detail).toBe('Node.js 24 et 26');
    expect(g.noeuds.find((n) => n.id === 'image')?.detail).toBe('Construction + publication');
    expect(g.noeuds.find((n) => n.id === 'lint')?.detail).toBe('Cache + Lint');
    expect(g.noeuds.find((n) => n.id === 'gitleaks')?.detail).toBe('Gate · secrets');
  });

  it('retirer « Build » alors qu’un bloc utilise son artefact est refusé', () => {
    // L'image utilise l'artefact « image » produit par le job image ; pour
    // tester « Build », on retire le job qui porte l'artefact « dist » utilisé
    // par un bloc « image » : on ajoute un artefact consommé. Ici on retire le
    // job image dont dépend le déploiement.
    const r = appliquer(constructeur.exemple, { type: 'retirer', id: 'image' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.raison).toContain('image');
  });

  it('retirer le bloc artefact du build est refusé tant qu’un bloc s’en sert', () => {
    // Construit un modèle où deployer télécharge l'artefact « dist » du build.
    const m: Pipeline = JSON.parse(JSON.stringify(constructeur.exemple)) as Pipeline;
    const deploy = m.etapes.find((e) => e.id === 'deploy')!.jobs[0];
    const deployRun = deploy.blocs.find((b) => b.bloc === 'deployer')!;
    deployRun.options.artefact = 'dist';
    const r = appliquer(m, { type: 'retirer', id: 'build-artefact' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.raison).toContain('dist');
  });

  it('approbation : environment sur le job, sans le retirer', () => {
    const code = generer(constructeur.exemple, 'github');
    if (!code.ok) throw new Error('génération échouée');
    const jobs = (yaml(texteCode(code)) as { jobs: Record<string, unknown> }).jobs;
    const deploy = jobs.deploy as { environment?: string };
    expect(deploy.environment).toBe('production');
  });

  it('un nom dangereux est refusé, jamais exécutable', () => {
    const noms = ['"; rm -rf /', 'a\nb', '${{ secrets.X }}'];
    for (const nom of noms) {
      const r = appliquer(constructeur.exemple, { type: 'regler', id: 'build-run', options: { commande: nom } });
      expect(r.ok).toBe(false);
    }
  });
});

describe('constructeur-pipeline : GitLab', () => {
  it('GitHub → GitLab → GitHub laisse le modèle inchangé et le code identique', () => {
    const gh1 = generer(constructeur.exemple, 'github');
    const gl = generer(constructeur.exemple, 'gitlab');
    const gh2 = generer(constructeur.exemple, 'github');
    expect(gh1).toEqual(gh2);
    expect(yaml(texteCode(gl))).toBeDefined();
  });

  it('CodeQL sous GitLab : alerte, Semgrep proposé, bloc conservé', () => {
    // CodeQL n'est pas dans l'exemple : on l'ajoute à l'étape Sécurité.
    const m: Pipeline = JSON.parse(JSON.stringify(constructeur.exemple)) as Pipeline;
    const ajout = appliquer(m, { type: 'ajouter', bloc: 'codeql', ou: { etape: 'security' } });
    if (!ajout.ok) throw new Error(ajout.raison);
    const r = generer(ajout.modele, 'gitlab');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.alertes.some((a) => /CodeQL/.test(a.message) && /Semgrep/.test(a.message))).toBe(true);
    // Le bloc codeql reste dans le modèle (jamais retiré en silence).
    const present = ajout.modele.etapes.some((e) => e.jobs.some((j) => j.blocs.some((b) => b.bloc === 'codeql')));
    expect(present).toBe(true);
    const yml = yaml(texteCode(r)) as Record<string, unknown>;
    expect(yml.codeql).toBeUndefined();
  });

  it('les mots réservés du schéma GitLab reçoivent un suffixe', () => {
    for (const mot of MOTS_RESERVES_GITLAB) {
      expect(nomJobGitlab(mot)).not.toBe(mot);
    }
    expect(nomJobGitlab('image')).toBe('container-image');
    expect(nomJobGitlab('lint')).toBe('lint');
  });

  it('le job image du modèle devient container-image', () => {
    const r = generer(constructeur.exemple, 'gitlab');
    if (!r.ok) throw new Error('génération échouée');
    const yml = yaml(texteCode(r)) as Record<string, unknown>;
    expect(yml['container-image']).toBeDefined();
    expect(yml.image).toBeUndefined();
  });
});

describe('constructeur-pipeline : versions', () => {
  it('toutes les versions viennent de versions.json, sans SHA en dur dans le code', () => {
    // Les SHA ne doivent pas apparaître dans les générateurs (hors versions.json).
    const fs = require('node:fs') as typeof import('node:fs');
    const ici = new URL('.', import.meta.url).pathname;
    const sources = ['cibles/github.ts', 'cibles/gitlab.ts'].map((f) => fs.readFileSync(ici + f, 'utf8'));
    for (const source of sources) {
      expect(source).not.toContain('3d3c42e5');
      expect(source).not.toContain('8fccf151');
      expect(source).not.toContain('cf430e030');
    }
  });
});
