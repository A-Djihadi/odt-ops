// Modèle d'exemple : le pipeline Node complet, partagé par les deux cibles
// GitHub Actions et GitLab CI. Il reproduit docs/references/pipeline.github.yml
// et pipeline.gitlab-ci.yml après lecture YAML.
import type { Pipeline, BlocPose } from './modele.ts';

function pose(id: string, bloc: string, options: Record<string, string> = {}): BlocPose {
  return { id, bloc, options };
}

export const EXEMPLE: Pipeline = {
  projet: { langage: 'node', version: '24', branche: 'main' },
  etapes: [
    {
      id: 'verify',
      titre: 'Vérifier',
      jobs: [
        { id: 'lint', titre: 'Lint', blocs: [pose('lint-preparer', 'preparer'), pose('lint-cache', 'cache'), pose('lint-run', 'lint')] },
        {
          id: 'tests',
          titre: 'Tests',
          blocs: [
            pose('tests-preparer', 'preparer'),
            pose('tests-cache', 'cache'),
            pose('tests-matrice', 'matrice', { versions: '24,26' }),
            pose('tests-run', 'tests'),
          ],
        },
        { id: 'gitleaks', titre: 'Secrets (gitleaks)', blocs: [pose('gitleaks-gate', 'gitleaks')] },
        { id: 'trivy', titre: 'Dependencies (trivy)', blocs: [pose('trivy-gate', 'trivy')] },
        { id: 'semgrep', titre: 'Code (semgrep)', blocs: [pose('semgrep-gate', 'semgrep')] },
        { id: 'hadolint', titre: 'Dockerfile (hadolint)', blocs: [pose('hadolint-gate', 'hadolint')] },
        { id: 'codeql', titre: 'Code (CodeQL)', blocs: [pose('codeql-gate', 'codeql')] },
      ],
    },
    {
      id: 'build',
      titre: 'Compiler',
      jobs: [
        {
          id: 'build',
          titre: 'Build',
          blocs: [
            pose('build-preparer', 'preparer'),
            pose('build-cache', 'cache'),
            pose('build-run', 'build'),
            pose('build-artefact', 'artefact', { nom: 'dist', dossier: 'dist/' }),
          ],
        },
      ],
    },
    {
      id: 'image',
      titre: 'Publier',
      jobs: [
        { id: 'image', titre: 'Image', blocs: [pose('image-run', 'image', { registre: 'ghcr.io/my-org/my-app' })] },
      ],
    },
    {
      id: 'deploy',
      titre: 'Déployer',
      jobs: [
        {
          id: 'deploy',
          titre: 'Deploy',
          blocs: [pose('deploy-approbation', 'approbation'), pose('deploy-run', 'deployer', { deploiement: 'deployment/my-app', conteneur: 'my-app' })],
        },
      ],
    },
  ],
};
