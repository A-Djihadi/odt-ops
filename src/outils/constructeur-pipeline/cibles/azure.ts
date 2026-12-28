// Générateur Azure Pipelines : (Pipeline) => Resultat, une fonction pure par
// cible (ADR-0009). Reproduit docs/references/pipeline.azure.yml pour le modèle
// Node complet, ainsi que les références Python et Java (même structure,
// tâches et commandes du langage). CodeQL n'a pas d'équivalent Azure : alerte +
// Semgrep proposé, bloc conservé (jamais retiré en silence).
//
// Particularités Azure apprises en validant la référence (ADR-0009) :
// - ManualValidation@1 exige un job `pool: server` : le bloc « approbation »
//   est détaché dans un job dédié, et le reste du job en dépend.
// - L'étape qui porte l'image est conditionnée à la branche principale ; les
//   étapes suivantes la citent dans `dependsOn`, ce qui les saute aussi hors main.
import { stringify } from 'yaml';
import type { Resultat, Alerte, Sortie } from '../../../lib/types.ts';
import type { Pipeline, Job, BlocPose } from '../modele.ts';
import { blocParId } from '../catalogue.ts';
import { VERSIONS, type LangageProfil } from '../versions.ts';

function profil(langage: string): LangageProfil {
  return VERSIONS.langages[langage] ?? VERSIONS.langages.node;
}

// La version Azure porte un suffixe par langage (« 24 » → « 24.x », « 3.13 »
// reste « 3.13 »). La clé de matrice suit la même forme sans point.
function versionAzure(langage: string, version: string): string {
  return version + profil(langage).suffixe;
}

function cleMatrice(langage: string, version: string): string {
  const prefixe = ({ node: 'v', python: 'py', java: 'jdk' } as Record<string, string>)[langage] ?? 'v';
  return prefixe + version.replace(/\./g, '');
}

function checkout(persist = true, profondeur?: number): Record<string, unknown> {
  const c: Record<string, unknown> = { checkout: 'self', persistCredentials: persist };
  if (profondeur !== undefined) c.fetchDepth = profondeur;
  return c;
}

// Tâche d'installation du langage. Node : UseNode@1, Python : UsePythonVersion@0,
// Java : JavaToolInstaller@1 (source : learn.microsoft.com, 26/12/2026).
function tacheSetup(langage: string, version: string): Record<string, unknown> {
  const p = profil(langage);
  if (langage === 'java') {
    return {
      task: p.tache,
      inputs: { versionSpec: version, jdkArchitectureOption: 'x64', jdkSourceOption: 'PreInstalled' },
    };
  }
  return { task: p.tache, inputs: { [p.entreeVersion]: version } };
}

// La version d'un job : celle de la matrice quand le job en a une, sinon la
// version par défaut du langage.
function versionJob(job: Job, p: Pipeline): string {
  const matrice = job.blocs.find((b) => b.bloc === 'matrice');
  if (matrice) return '$(VERSION)';
  return versionAzure(p.projet.langage, p.projet.version);
}

export function generer(p: Pipeline): Resultat {
  const alertes: Alerte[] = [];
  const stages: Record<string, unknown>[] = [];
  const idsParEtape = p.etapes.map((e) => e.id);

  for (let i = 0; i < p.etapes.length; i++) {
    const etape = p.etapes[i];
    const precedents = i > 0 ? [idsParEtape[i - 1]] : [];
    const jobs: Record<string, unknown>[] = [];

    for (const job of etape.jobs) {
      // Job autonome (gate) : un seul bloc de genre « gate ».
      const gates = job.blocs.filter((b) => blocParId(b.bloc)?.genre === 'gate');
      if (gates.length === 1 && job.blocs.length === 1) {
        const gate = gates[0];
        const jobYaml = genererGate(job.id, gate.bloc, gate.options, job.titre);
        if (jobYaml !== null) jobs.push(jobYaml);
        continue;
      }

      // Bloc « approbation » : un job `pool: server` dédié, puis le reste du job.
      const approbation = job.blocs.find((b) => b.bloc === 'approbation');
      if (approbation) {
        jobs.push(genererApprobation(approbation.options));
        const restant = job.blocs.filter((b) => b.bloc !== 'approbation');
        jobs.push(genererJob(job, restant, p, restant.length > 0 ? ['approve'] : [], alertes));
        continue;
      }

      jobs.push(genererJob(job, job.blocs, p, [], alertes));
    }

    const stage: Record<string, unknown> = {
      stage: etape.id,
      displayName: etape.titre,
      dependsOn: precedents,
      jobs,
    };
    // L'étape qui porte l'image est réservée à la branche principale.
    if (etape.jobs.some((j) => j.blocs.some((b) => b.bloc === 'image'))) {
      stage.condition = "and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))";
    }
    stages.push(stage);
  }

  // Bloc non pris en charge (CodeQL) : alerte + remplaçant, jamais retiré.
  for (const job of p.etapes.flatMap((e) => e.jobs)) {
    for (const pose of job.blocs) {
      const bloc = blocParId(pose.bloc);
      if (bloc?.technos && !bloc.technos.includes('azure')) {
        const remplacant = bloc.remplace ? ` Essaie « ${blocParId(bloc.remplace)?.titre} » à la place.` : '';
        alertes.push({ niveau: 'attention', message: `Le constructeur ne génère pas « ${bloc.titre} » pour Azure Pipelines.${remplacant}` });
      }
    }
  }

  const entete: Record<string, unknown> = {
    trigger: { branches: { include: [p.projet.branche] } },
    pool: { vmImage: 'ubuntu-latest' },
    stages,
  };

  const texte = `${stringify(entete, { lineWidth: 0 }).trimEnd()}\n`;
  const sorties: Sortie[] = [{ type: 'code', titre: 'Azure Pipelines', langage: 'yaml', texte, fichier: 'azure-pipelines.yml' }];

  const vus = new Set<string>();
  const uniques = alertes.filter((a) => (vus.has(a.message) ? false : (vus.add(a.message), true)));
  return { ok: true, sorties, alertes: uniques };
}

// Job composé (steps). L'installation du langage est différée après le bloc
// « cache » (Cache@2) : dans Azure, le cache se restaure avant `npm ci`/équivalent.
function genererJob(job: Job, blocs: BlocPose[], p: Pipeline, dependsOn: string[], alertes: Alerte[]): Record<string, unknown> {
  const langage = profil(p.projet.langage);
  const matrice = blocs.find((b) => b.bloc === 'matrice');
  const avecCache = blocs.some((b) => b.bloc === 'cache');
  const steps: Record<string, unknown>[] = [];
  let installPendu = false;

  for (const pose of blocs) {
    switch (pose.bloc) {
      case 'preparer':
        steps.push(checkout(false));
        steps.push(tacheSetup(p.projet.langage, versionJob(job, p)));
        installPendu = true;
        break;
      case 'cache': {
        const verrou = pose.options.verrou ?? langage.verrou;
        steps.push({
          task: 'Cache@2',
          inputs: {
            key: `${langage.cachePrefixe} | "$(Agent.OS)" | ${verrou}`,
            path: `$(${langage.cacheVariable})`,
          },
        });
        break;
      }
      case 'lint':
      case 'tests':
      case 'build': {
        if (installPendu) {
          steps.push({ script: langage.install });
          installPendu = false;
        }
        const commande = pose.options.commande ?? langage[pose.bloc];
        steps.push({ script: commande });
        break;
      }
      case 'matrice':
        break;
      case 'artefact':
        steps.push({
          task: 'PublishPipelineArtifact@1',
          inputs: { targetPath: (pose.options.dossier ?? langage.dossier).replace(/\/$/, ''), artifactName: pose.options.nom ?? langage.dossier },
        });
        break;
      case 'image': {
        steps.push(checkout(false));
        steps.push({ task: 'Docker@2', inputs: { command: 'login', containerRegistry: 'my-registry-connection' } });
        steps.push({
          script:
            [
              'set -e',
              'docker build -t "$IMAGE:$BUILD_SOURCEVERSION" .',
              'docker push "$IMAGE:$BUILD_SOURCEVERSION"',
              "docker inspect --format '{{index .RepoDigests 0}}' \"$IMAGE:$BUILD_SOURCEVERSION\" > image.txt",
            ].join('\n') + '\n',
        });
        steps.push({ task: 'PublishPipelineArtifact@1', inputs: { targetPath: 'image.txt', artifactName: 'image' } });
        break;
      }
      case 'deployer': {
        const deploiement = pose.options.deploiement ?? 'deployment/my-app';
        const conteneur = pose.options.conteneur ?? 'my-app';
        steps.push({ checkout: 'none' });
        steps.push({ task: 'DownloadPipelineArtifact@2', inputs: { artifactName: 'image', targetPath: '$(Pipeline.Workspace)/image' } });
        steps.push({
          task: 'Kubernetes@1',
          inputs: {
            connectionType: 'Kubernetes Service Connection',
            kubernetesServiceEndpoint: 'my-cluster-connection',
            command: 'login',
          },
        });
        steps.push({
          script:
            [
              'set -e',
              `kubectl set image ${deploiement} ${conteneur}="$(cat "$PIPELINE_WORKSPACE/image/image.txt")"`,
              `kubectl rollout status ${deploiement} --timeout=120s`,
            ].join('\n') + '\n',
        });
        break;
      }
      default:
        alertes.push({ niveau: 'attention', message: `Bloc inconnu ignoré : ${pose.bloc}.` });
    }
  }
  if (installPendu) steps.push({ script: langage.install });

  const jobYaml: Record<string, unknown> = { job: job.id, displayName: job.titre };
  const variables: Record<string, string> = {};
  if (avecCache) variables[langage.cacheVariable] = langage.cacheDossier;
  // Le script d'image lit $IMAGE : la variable doit être déclarée sur le job.
  const image = blocs.find((b) => b.bloc === 'image');
  if (image) variables.IMAGE = image.options.registre ?? 'ghcr.io/my-org/my-app';
  if (Object.keys(variables).length > 0) jobYaml.variables = variables;
  if (matrice) {
    const versions = (matrice.options.versions ?? langage.matrice.join(',')).split(',').map((v) => v.trim());
    const lignes: Record<string, { VERSION: string }> = {};
    for (const v of versions) lignes[cleMatrice(p.projet.langage, v)] = { VERSION: versionAzure(p.projet.langage, v) };
    jobYaml.strategy = { matrix: lignes };
  }
  if (dependsOn.length > 0) jobYaml.dependsOn = dependsOn;
  jobYaml.steps = steps;
  return jobYaml;
}

function genererApprobation(options: Record<string, string>): Record<string, unknown> {
  return {
    job: 'approve',
    displayName: 'Approbation',
    pool: 'server',
    timeoutInMinutes: 1440,
    steps: [
      {
        task: 'ManualValidation@1',
        inputs: {
          notifyUsers: '',
          instructions: options.message ?? 'Vérifier avant de déployer',
          onTimeout: 'reject',
        },
      },
    ],
  };
}

function genererGate(id: string, bloc: string, options: Record<string, string>, titre: string): Record<string, unknown> | null {
  switch (bloc) {
    case 'gitleaks':
      return {
        job: id,
        displayName: titre,
        steps: [
          checkout(false, 0),
          { script: `docker run --rm -v "$PWD:/repo:ro" -w /repo ${VERSIONS.conteneurs.gitleaks} git . --redact` },
        ],
      };
    case 'trivy':
      return {
        job: id,
        displayName: titre,
        steps: [
          checkout(false),
          { script: `docker run --rm -v "$PWD:/repo:ro" -w /repo ${VERSIONS.conteneurs.trivy} fs --scanners vuln,misconfig --severity ${options.gravite ?? 'HIGH,CRITICAL'} --exit-code 1 .` },
        ],
      };
    case 'semgrep':
      return {
        job: id,
        displayName: titre,
        steps: [
          checkout(false),
          { script: `docker run --rm -v "$PWD:/repo:ro" -w /repo ${VERSIONS.conteneurs.semgrep} semgrep scan --config ${options.regles ?? 'p/default'} --error --metrics=off .` },
        ],
      };
    case 'hadolint':
      return {
        job: id,
        displayName: titre,
        steps: [
          checkout(false),
          { script: `docker run --rm -v "$PWD:/repo:ro" -w /repo ${VERSIONS.conteneurs.hadolint} hadolint ${options.chemin ?? 'Dockerfile'}` },
        ],
      };
    default:
      return null;
  }
}
