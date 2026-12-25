// Générateur GitHub Actions : (Pipeline) => Resultat, une fonction pure par
// cible (ADR-0009). Reproduit docs/references/pipeline.github.yml pour le modèle
// Node complet. Les SHA et digests viennent de data/catalogue/versions.json.
import { stringify } from 'yaml';
import type { Resultat, Alerte, Sortie } from '../../../lib/types.ts';
import type { Pipeline, Job } from '../modele.ts';
import { blocParId } from '../catalogue.ts';
import { VERSIONS } from '../versions.ts';

function checkout(persist = true, profondeur?: number): Record<string, unknown> {
  const with_: Record<string, unknown> = { 'persist-credentials': persist };
  if (profondeur !== undefined) with_['fetch-depth'] = profondeur;
  return { uses: `actions/checkout@${VERSIONS.actions.checkout.sha}`, with: with_ };
}

function setupNode(version: string, cache: boolean): Record<string, unknown> {
  const with_: Record<string, unknown> = { 'node-version': version };
  if (cache) with_.cache = 'npm';
  return { uses: `actions/setup-node@${VERSIONS.actions['setup-node'].sha}`, with: with_ };
}

// Un job avec la matrice récupère la version depuis la matrice.
function versionJob(job: Job, projet: Pipeline['projet']): string {
  if (job.blocs.some((b) => b.bloc === 'matrice')) return '${{ matrix.version }}';
  return projet.version;
}

export function generer(p: Pipeline): Resultat {
  const alertes: Alerte[] = [];
  const jobs: Record<string, Record<string, unknown>> = {};
  const idsParEtape: string[][] = p.etapes.map((e) => e.jobs.map((j) => j.id));
  const tousIds = idsParEtape.flat();

  for (let i = 0; i < p.etapes.length; i++) {
    const etape = p.etapes[i];
    const precedents = i > 0 ? idsParEtape[i - 1] : [];
    for (const job of etape.jobs) {
      const blocs = job.blocs.map((b) => b.bloc);
      const matrice = job.blocs.find((b) => b.bloc === 'matrice');
      const cache = blocs.includes('cache');
      const etapes: Record<string, unknown>[] = [];

      // Blocs de sécurité = jobs autonomes.
      const gates = job.blocs.filter((b) => blocParId(b.bloc)?.genre === 'gate');
      if (gates.length === 1 && job.blocs.length === 1) {
        const gate = gates[0];
        const jobYaml = genererGate(gate.bloc, gate.options, job.titre);
        if (jobYaml === null) {
          // Bloc non pris en charge : ne doit jamais arriver ici (CodeQL est
          // filtré côté cible), mais on le signale plutôt que de le retirer.
          const remplacant = blocParId(gate.bloc)?.remplace;
          alertes.push({
            niveau: 'attention',
            message: `Le constructeur ne génère pas « ${blocParId(gate.bloc)?.titre} » pour GitHub Actions.${remplacant ? ` Essaie « ${blocParId(remplacant)?.titre} » à la place.` : ''}`,
          });
          continue;
        }
        jobs[job.id] = avecNeeds(jobYaml, precedents);
        continue;
      }

      // Job composé : on ajoute les étapes dans l'ordre des blocs.
      for (const pose of job.blocs) {
        switch (pose.bloc) {
          case 'preparer':
            etapes.push(checkout(false));
            etapes.push(setupNode(versionJob(job, p.projet), cache));
            etapes.push({ run: VERSIONS.commandes['npm-install'] });
            break;
          case 'cache':
            // Géré via le flag `cache` de setup-node (aucune étape propre).
            break;
          case 'lint':
          case 'tests':
          case 'build': {
            const commande = pose.options.commande ?? VERSIONS.commandes[pose.bloc];
            etapes.push({ run: commande });
            break;
          }
          case 'matrice':
            break;
          case 'artefact':
            etapes.push({
              uses: `actions/upload-artifact@${VERSIONS.actions['upload-artifact'].sha}`,
              with: {
                name: pose.options.nom ?? 'dist',
                path: pose.options.dossier ?? 'dist/',
                'if-no-files-found': 'error',
              },
            });
            break;
          case 'image': {
            const IMAGE = pose.options.registre ?? 'ghcr.io/my-org/my-app';
            etapes.push(checkout(false));
            etapes.push({
              uses: `docker/login-action@${VERSIONS.actions['docker-login'].sha}`,
              with: { registry: 'ghcr.io', username: '${{ github.actor }}', password: '${{ secrets.GITHUB_TOKEN }}' },
            });
            etapes.push({
              run: [
                'docker build -t "$IMAGE:$GITHUB_SHA" .',
                'docker push "$IMAGE:$GITHUB_SHA"',
                "docker inspect --format '{{index .RepoDigests 0}}' \"$IMAGE:$GITHUB_SHA\" > image.txt",
              ].join('\n') + '\n',
            });
            etapes.push({
              uses: `actions/upload-artifact@${VERSIONS.actions['upload-artifact'].sha}`,
              with: { name: 'image', path: 'image.txt', 'if-no-files-found': 'error' },
            });
            break;
          }
          case 'approbation':
            // Sur GitHub : environment sur le job (réglée plus bas).
            break;
          case 'deployer': {
            etapes.push({
              uses: `actions/download-artifact@${VERSIONS.actions['download-artifact'].sha}`,
              with: { name: 'image' },
            });
            etapes.push({
              env: { KUBE_CONFIG: '${{ secrets.KUBE_CONFIG }}' },
              run: [
                'umask 077',
                "printf '%s' \"$KUBE_CONFIG\" > \"$RUNNER_TEMP/kubeconfig\"",
                'export KUBECONFIG="$RUNNER_TEMP/kubeconfig"',
                `kubectl set image ${pose.options.deploiement ?? 'deployment/my-app'} ${pose.options.conteneur ?? 'my-app'}="$(cat image.txt)"`,
                `kubectl rollout status ${pose.options.deploiement ?? 'deployment/my-app'} --timeout=120s`,
              ].join('\n') + '\n',
            });
            break;
          }
          default:
            alertes.push({ niveau: 'attention', message: `Bloc inconnu ignoré : ${pose.bloc}.` });
        }
      }

      const jobYaml: Record<string, unknown> = {
        name: job.titre,
        'runs-on': 'ubuntu-latest',
        permissions: { contents: 'read' },
        steps: etapes,
      };
      if (matrice) {
        jobYaml.strategy = { matrix: { version: (matrice.options.versions ?? '24,26').split(',').map((v) => v.trim()) } };
      }
      if (blocs.includes('image')) {
        jobYaml.if = "github.ref == 'refs/heads/main'";
        jobYaml.permissions = { contents: 'read', packages: 'write' };
        const image = job.blocs.find((b) => b.bloc === 'image');
        jobYaml.env = { IMAGE: image?.options.registre ?? 'ghcr.io/my-org/my-app' };
      }
      if (blocs.includes('approbation')) {
        jobYaml.environment = 'production';
      }
      if (blocs.includes('deployer') && !blocs.includes('image')) {
        jobYaml.permissions = {};
      }
      jobs[job.id] = avecNeeds(jobYaml, precedents);
    }
  }

  // Bloc non pris en charge : on signale, sans le retirer (ADR-0009).
  for (const job of p.etapes.flatMap((e) => e.jobs)) {
    for (const pose of job.blocs) {
      const bloc = blocParId(pose.bloc);
      if (bloc?.technos && !bloc.technos.includes('github')) {
        const remplacant = bloc.remplace ? ` Essaie « ${blocParId(bloc.remplace)?.titre} » à la place.` : '';
        alertes.push({ niveau: 'attention', message: `Le constructeur ne génère pas « ${bloc.titre} » pour GitHub Actions.${remplacant}` });
      }
    }
  }

  const entete: Record<string, unknown> = {
    name: 'CI',
    on: { push: { branches: [p.projet.branche] }, pull_request: null },
    permissions: {},
    concurrency: { group: 'ci-${{ github.ref }}', 'cancel-in-progress': false },
    jobs,
  };

  const texte = `${stringify(entete, { lineWidth: 0 }).trimEnd()}\n`;
  const sorties: Sortie[] = [
    { type: 'code', titre: 'GitHub Actions', langage: 'yaml', texte, fichier: '.github/workflows/ci.yml' },
  ];

  if (alertes.length > 0) {
    // Supprimer les doublons éventuels.
    const vus = new Set<string>();
    const uniques = alertes.filter((a) => (vus.has(a.message) ? false : (vus.add(a.message), true)));
    return { ok: true, sorties, alertes: uniques };
  }
  return { ok: true, sorties, alertes: [] };
}

function avecNeeds(job: Record<string, unknown>, precedents: string[]): Record<string, unknown> {
  if (precedents.length === 0) return job;
  return { needs: precedents, ...job };
}

function genererGate(bloc: string, options: Record<string, string>, titre: string): Record<string, unknown> | null {
  switch (bloc) {
    case 'gitleaks':
      return {
        name: titre,
        'runs-on': 'ubuntu-latest',
        permissions: { contents: 'read' },
        steps: [
          checkout(false, 0),
          { run: `docker run --rm -v "$PWD:/repo:ro" -w /repo ${VERSIONS.conteneurs.gitleaks} git . --redact` },
        ],
      };
    case 'trivy':
      return {
        name: titre,
        'runs-on': 'ubuntu-latest',
        permissions: { contents: 'read' },
        steps: [
          checkout(false),
          { run: `docker run --rm -v "$PWD:/repo:ro" -w /repo ${VERSIONS.conteneurs.trivy} fs --scanners vuln,misconfig --severity ${options.gravite ?? 'HIGH,CRITICAL'} --exit-code 1 .` },
        ],
      };
    case 'semgrep':
      return {
        name: titre,
        'runs-on': 'ubuntu-latest',
        permissions: { contents: 'read' },
        steps: [
          checkout(false),
          { run: `docker run --rm -v "$PWD:/repo:ro" -w /repo ${VERSIONS.conteneurs.semgrep} semgrep scan --config ${options.regles ?? 'p/default'} --error --metrics=off .` },
        ],
      };
    case 'hadolint':
      return {
        name: titre,
        'runs-on': 'ubuntu-latest',
        permissions: { contents: 'read' },
        steps: [
          checkout(false),
          { run: `docker run --rm -v "$PWD:/repo:ro" -w /repo ${VERSIONS.conteneurs.hadolint} hadolint ${options.chemin ?? 'Dockerfile'}` },
        ],
      };
    case 'codeql':
      return {
        name: titre,
        'runs-on': 'ubuntu-latest',
        permissions: { contents: 'read', 'security-events': 'write' },
        steps: [
          checkout(false),
          {
            uses: `github/codeql-action/init@${VERSIONS.actions['codeql-action'].sha}`,
            with: { languages: options.langage ?? 'javascript-typescript' },
          },
          { uses: `github/codeql-action/analyze@${VERSIONS.actions['codeql-action'].sha}` },
        ],
      };
    default:
      return null;
  }
}

export { VERSIONS };
