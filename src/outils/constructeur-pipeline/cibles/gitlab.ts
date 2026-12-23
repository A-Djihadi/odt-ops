// Générateur GitLab CI : (Pipeline) => Resultat, fonction pure par cible
// (ADR-0009). Reproduit docs/references/pipeline.gitlab-ci.yml pour le modèle
// Node complet. « image » est un mot réservé GitLab : le job d'image reçoit un
// suffixe (« container-image ») ; les autres mots réservés du schéma reçoivent
// « -job ». CodeQL n'est pas pris en charge : alerte + Semgrep proposé, bloc
// conservé dans le modèle (jamais retiré en silence).
import { stringify } from 'yaml';
import type { Resultat, Alerte, Sortie } from '../../../lib/types.ts';
import type { Pipeline } from '../modele.ts';
import { blocParId } from '../catalogue.ts';
import { VERSIONS } from '../versions.ts';

// Mots réservés du schéma GitLab qui ne peuvent pas servir de nom de job.
export const MOTS_RESERVES_GITLAB = [
  'image',
  'stages',
  'cache',
  'variables',
  'workflow',
  'include',
  'default',
  'services',
  'before_script',
  'after_script',
  'pages',
  'spec',
  'trigger',
  'extends',
  'rules',
  'script',
  'artifacts',
  'environment',
  'release',
  'secrets',
  'run',
];

export function nomJobGitlab(id: string): string {
  if (!MOTS_RESERVES_GITLAB.includes(id)) return id;
  if (id === 'image') return 'container-image';
  return `${id}-job`;
}

function nodeImage(p: Pipeline): string {
  return VERSIONS.conteneurs.node;
}

function scriptCache(): Record<string, unknown> {
  return { key: { files: ['package-lock.json'] }, paths: ['.npm/'] };
}

export function generer(p: Pipeline): Resultat {
  const alertes: Alerte[] = [];
  const jobs: Record<string, Record<string, unknown>> = {};

  for (const etape of p.etapes) {
    for (const job of etape.jobs) {
      const blocs = job.blocs.map((b) => b.bloc);
      const matrice = job.blocs.find((b) => b.bloc === 'matrice');

      // Job autonome (gate) : un seul bloc de genre « gate ».
      const gates = job.blocs.filter((b) => blocParId(b.bloc)?.genre === 'gate');
      if (gates.length === 1 && job.blocs.length === 1) {
        const gate = gates[0];
        const jobYaml = genererGate(gate.bloc, gate.options, job.titre, etape.id, p);
        if (jobYaml !== null) {
          jobs[nomJobGitlab(job.id)] = jobYaml;
        }
        continue;
      }

      const script: string[] = [];
      let image: string | Record<string, unknown> | undefined;
      let cache: Record<string, unknown> | undefined;
      const jobYaml: Record<string, unknown> = { stage: etape.id };

      for (const pose of job.blocs) {
        switch (pose.bloc) {
          case 'preparer':
            image = matrice ? `node:\${VERSION}-alpine` : nodeImage(p);
            script.push(VERSIONS.commandes['npm-install-cache']);
            break;
          case 'cache':
            cache = scriptCache();
            break;
          case 'lint':
          case 'tests':
          case 'build': {
            const commande = pose.options.commande ?? VERSIONS.commandes[pose.bloc];
            script.push(commande);
            break;
          }
          case 'matrice':
            break;
          case 'artefact':
            jobYaml.artifacts = { name: pose.options.nom ?? 'dist', paths: [pose.options.dossier ?? 'dist/'] };
            break;
          case 'image': {
            // docker dind + publication + image.txt (digest).
            image = VERSIONS.conteneurs['docker-cli'];
            jobYaml.services = [VERSIONS.conteneurs['docker-dind']];
            jobYaml.variables = { DOCKER_TLS_CERTDIR: '/certs', IMAGE: '$CI_REGISTRY_IMAGE' };
            jobYaml.rules = [{ if: '$CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH' }];
            script.push(
              'echo "$CI_REGISTRY_PASSWORD" | docker login "$CI_REGISTRY" -u "$CI_REGISTRY_USER" --password-stdin',
              'docker build -t "$IMAGE:$CI_COMMIT_SHA" .',
              'docker push "$IMAGE:$CI_COMMIT_SHA"',
              "docker inspect --format '{{index .RepoDigests 0}}' \"$IMAGE:$CI_COMMIT_SHA\" > image.txt",
            );
            jobYaml.artifacts = { paths: ['image.txt'] };
            break;
          }
          case 'approbation':
            // when: manual sur la branche principale, sans retirer le job.
            jobYaml.environment = 'production';
            jobYaml.rules = [
              { if: '$CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH', when: 'manual', allow_failure: false },
            ];
            break;
          case 'deployer': {
            image = { name: VERSIONS.conteneurs.kubectl, entrypoint: [''] };
            script.push(
              `kubectl set image ${pose.options.deploiement ?? 'deployment/my-app'} ${pose.options.conteneur ?? 'my-app'}="$(cat image.txt)"`,
              `kubectl rollout status ${pose.options.deploiement ?? 'deployment/my-app'} --timeout=120s`,
            );
            break;
          }
          default:
            alertes.push({ niveau: 'attention', message: `Bloc inconnu ignoré : ${pose.bloc}.` });
        }
      }

      if (image !== undefined) jobYaml.image = image;
      if (cache !== undefined) jobYaml.cache = cache;
      if (matrice) {
        jobYaml.parallel = { matrix: [{ VERSION: (matrice.options.versions ?? '24,26').split(',').map((v) => v.trim()) }] };
      }
      if (script.length > 0) jobYaml.script = script;
      jobs[nomJobGitlab(job.id)] = jobYaml;
    }
  }

  // Bloc non pris en charge (CodeQL) : alerte + remplaçant, jamais retiré.
  for (const job of p.etapes.flatMap((e) => e.jobs)) {
    for (const pose of job.blocs) {
      const bloc = blocParId(pose.bloc);
      if (bloc?.technos && !bloc.technos.includes('gitlab')) {
        const remplacant = bloc.remplace ? ` Pour l’analyse statique, essaie Semgrep.` : '';
        alertes.push({ niveau: 'attention', message: `Le constructeur ne génère pas « ${bloc.titre} » pour GitLab CI.${remplacant}` });
      }
    }
  }

  const entete: Record<string, unknown> = {
    stages: p.etapes.map((e) => e.id),
    workflow: {
      rules: [{ if: '$CI_PIPELINE_SOURCE == "merge_request_event"' }, { if: '$CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH' }],
    },
    ...jobs,
  };

  const texte = `${stringify(entete, { lineWidth: 0 }).trimEnd()}\n`;
  const sorties: Sortie[] = [{ type: 'code', titre: 'GitLab CI', langage: 'yaml', texte, fichier: '.gitlab-ci.yml' }];

  const vus = new Set<string>();
  const uniques = alertes.filter((a) => (vus.has(a.message) ? false : (vus.add(a.message), true)));
  return { ok: true, sorties, alertes: uniques };
}

function genererGate(
  bloc: string,
  options: Record<string, string>,
  titre: string,
  stage: string,
  _p: Pipeline,
): Record<string, unknown> | null {
  const base: Record<string, unknown> = { stage };
  switch (bloc) {
    case 'gitleaks':
      return {
        ...base,
        image: { name: VERSIONS.conteneurs.gitleaks, entrypoint: [''] },
        variables: { GIT_DEPTH: '0' },
        script: ['gitleaks git . --redact'],
      };
    case 'trivy':
      return {
        ...base,
        image: { name: VERSIONS.conteneurs.trivy, entrypoint: [''] },
        script: [`trivy fs --scanners vuln,misconfig --severity ${options.gravite ?? 'HIGH,CRITICAL'} --exit-code 1 .`],
      };
    case 'semgrep':
      return {
        ...base,
        image: VERSIONS.conteneurs.semgrep,
        script: [`semgrep scan --config ${options.regles ?? 'p/default'} --error --metrics=off .`],
      };
    case 'hadolint':
      return {
        ...base,
        image: VERSIONS.conteneurs.hadolint,
        script: [`hadolint ${options.chemin ?? 'Dockerfile'}`],
      };
    default:
      return null;
  }
}
