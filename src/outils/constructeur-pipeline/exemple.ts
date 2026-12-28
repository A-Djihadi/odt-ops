// Modèle d'exemple : le pipeline Node complet de la maquette Relais, partagé
// par les cibles GitHub Actions, GitLab CI, Azure Pipelines (et Jenkins). Il
// reproduit
// docs/references/pipeline.github.yml et pipeline.gitlab-ci.yml après lecture
// YAML : 5 étapes, 7 jobs, 2 gates (Gitleaks et Trivy).
import type { Pipeline, BlocPose } from './modele.ts';
import { VERSIONS } from './versions.ts';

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
      ],
    },
    {
      id: 'security',
      titre: 'Sécurité',
      jobs: [
        { id: 'gitleaks', titre: 'Secrets (Gitleaks)', blocs: [pose('gitleaks-gate', 'gitleaks')] },
        { id: 'trivy', titre: 'Dépendances (Trivy)', blocs: [pose('trivy-gate', 'trivy')] },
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
      jobs: [{ id: 'image', titre: 'Image Docker', blocs: [pose('image-run', 'image', { registre: 'ghcr.io/my-org/my-app' })] }],
    },
    {
      id: 'deploy',
      titre: 'Déployer',
      jobs: [
        {
          id: 'deploy',
          titre: 'Production',
          blocs: [pose('deploy-approbation', 'approbation'), pose('deploy-run', 'deployer', { deploiement: 'deployment/my-app', conteneur: 'my-app' })],
        },
      ],
    },
  ],
};

// Même exemple pour un autre langage (Python, Java) : seuls la version, la
// matrice et le dossier d'artefact changent, lus dans data/catalogue/versions.json.
export function exemplePour(langage: 'node' | 'python' | 'java'): Pipeline {
  const m = JSON.parse(JSON.stringify(EXEMPLE)) as Pipeline;
  const profil = VERSIONS.langages[langage] ?? VERSIONS.langages.node;
  m.projet.langage = langage;
  m.projet.version = profil.version;
  for (const job of m.etapes.flatMap((e) => e.jobs)) {
    for (const b of job.blocs) {
      if (b.bloc === 'matrice') b.options.versions = profil.matrice.join(',');
      if (b.bloc === 'artefact') {
        b.options.nom = profil.dossier;
        b.options.dossier = `${profil.dossier}/`;
      }
    }
  }
  return m;
}
