// Générateur Jenkinsfile déclaratif : (Pipeline) => Resultat, une fonction pure
// par cible (ADR-0009). Reproduit docs/references/pipeline.Jenkinsfile pour le
// modèle Node complet. La matrice de versions devient une branche `parallel`
// par version (Jenkins refuse `matrix` dans `parallel`). La shared library
// (cible « jenkins-shared-library ») enveloppe la même sortie dans
// `vars/<nom>.groovy` et ajoute le `Jenkinsfile` d'appel `@Library(...) _`.
import type { Resultat, Alerte, Sortie } from '../../../lib/types.ts';
import type { Pipeline, Job, BlocPose } from '../modele.ts';
import { blocParId } from '../catalogue.ts';
import { VERSIONS } from '../versions.ts';

// Échappement Groovy d'une valeur saisie, pour une chaîne entre apostrophes :
// antislash, apostrophe et dollar sont neutralisés (le dollar sinon serait
// interpolé dans une GString ; ici la commande doit rester littérale).
export function echapperGroovy(texte: string): string {
  return texte.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\$/g, '\\$');
}

// Commande `sh` issue d'une saisie utilisateur : échappée. Les commandes du
// générateur, elles, sont écrites littéralement (leur `$` est réservé au shell).
function shUtilisateur(commande: string): string {
  if (commande.includes('\n')) {
    // Multi-lignes : triples apostrophes, retours à la ligne conservés.
    const corps = commande.replace(/'''/g, "\\'\\'\\'");
    return `sh '''${corps}'''`;
  }
  return `sh '${echapperGroovy(commande)}'`;
}

function indent(n: number, texte: string): string {
  const pad = '  '.repeat(n);
  return texte.split('\n').map((l) => (l ? pad + l : l)).join('\n');
}

function imageNode(version: string | null): string {
  return version ? `node:${version}-alpine` : VERSIONS.conteneurs.node;
}

export function generer(p: Pipeline): Resultat {
  const alertes: Alerte[] = [];
  const corps: string[] = [];
  corps.push('pipeline {');
  corps.push('  agent none');
  corps.push('  options {');
  corps.push("    timeout(time: 60, unit: 'MINUTES')");
  corps.push('  }');
  corps.push('  stages {');
  for (const etape of p.etapes) corps.push(indent(2, genererEtape(etape, p)));
  corps.push('  }');
  corps.push('}');

  for (const job of p.etapes.flatMap((e) => e.jobs)) {
    for (const pose of job.blocs) {
      const bloc = blocParId(pose.bloc);
      if (bloc?.technos && !bloc.technos.includes('jenkins')) {
        const remplacant = bloc.remplace ? ` Essaie « ${blocParId(bloc.remplace)?.titre} » à la place.` : '';
        alertes.push({ niveau: 'attention', message: `Le constructeur ne génère pas « ${bloc.titre} » pour Jenkins.${remplacant}` });
      }
    }
  }

  const texte = `${corps.join('\n')}\n`;
  const sorties: Sortie[] = [{ type: 'code', titre: 'Jenkinsfile', langage: 'groovy', texte, fichier: 'Jenkinsfile' }];

  const vus = new Set<string>();
  const uniques = alertes.filter((a) => (vus.has(a.message) ? false : (vus.add(a.message), true)));
  return { ok: true, sorties, alertes: uniques };
}

// Identifiant Groovy valide pour le fichier `vars/` et l'appel : `my-shared-library`
// devient `mySharedLibrary` (un tiret dans un appel serait lu comme une
// soustraction). Le nom de la bibliothèque dans `@Library('...')`, lui, garde
// ses tirets.
export function identifiantGroovy(nom: string): string {
  return nom.replace(/-+([a-z0-9])/g, (_, c: string) => c.toUpperCase());
}

// Shared library : enveloppe le Jenkinsfile dans vars/<id>.groovy (déf. call +
// pipeline entier) et ajoute le Jenkinsfile d'appel `@Library('<biblio>@<version>') _`.
export function genererSharedLibrary(p: Pipeline, nom: string, version: string): Resultat {
  const r = generer(p);
  const id = identifiantGroovy(nom);
  const jenkinsfile = r.ok ? (r.sorties[0] as { texte: string }).texte : '';
  const corps = jenkinsfile.trimEnd().split('\n').map((l) => (l ? `  ${l}` : l)).join('\n');
  const groovy = [
    '#!/usr/bin/env groovy',
    `// Shared library « ${nom} ». Un pipeline entier dans une méthode \`call\`.`,
    'def call(Map params = [:]) {',
    corps,
    '}',
    '',
  ].join('\n');
  const appel = `@Library('${nom}@${version}') _\n\n${id}()\n`;
  return {
    ok: true,
    sorties: [
      { type: 'code', titre: 'Shared library', langage: 'groovy', texte: groovy, fichier: `vars/${id}.groovy` },
      { type: 'code', titre: "Jenkinsfile d'appel", langage: 'groovy', texte: appel, fichier: 'Jenkinsfile' },
    ],
    alertes: r.ok ? r.alertes : [],
  };
}

function genererEtape(etape: { id: string; titre: string; jobs: Job[] }, p: Pipeline): string {
  const lignes: string[] = [];
  lignes.push(`stage('${echapperGroovy(etape.titre)}') {`);
  const corps: string[] = [];
  const branches = etape.jobs.flatMap((job) => branchesJob(job, p));

  if (branches.length > 1) {
    corps.push('parallel {');
    for (const b of branches) corps.push(indent(1, b));
    corps.push('}');
  } else {
    // Un seul job (ou une seule branche) : son corps directement dans l'étape.
    corps.push(...corpsJob(etape.jobs[0], p, null));
  }

  lignes.push(indent(1, corps.join('\n')));
  lignes.push('}');
  return lignes.join('\n');
}

// Un job devient une ou plusieurs branches `stage(...)` (une par version de la matrice).
function branchesJob(job: Job, p: Pipeline): string[] {
  const matrice = job.blocs.find((b) => b.bloc === 'matrice');
  const versions = matrice ? (matrice.options.versions ?? '24,26').split(',').map((v) => v.trim()) : null;
  if (!versions) {
    return [`stage('${echapperGroovy(job.titre)}') {\n${indent(1, corpsJob(job, p, null).join('\n'))}\n}`];
  }
  return versions.map((v) => {
    const sansMatrice = { ...job, titre: `${job.titre} (${v})`, blocs: job.blocs.filter((b) => b.bloc !== 'matrice') };
    return `stage('${echapperGroovy(sansMatrice.titre)}') {\n${indent(1, corpsJob(sansMatrice, p, v).join('\n'))}\n}`;
  });
}

// Corps d'un job (agent, environment, when, steps), sans l'enveloppe `stage`.
function corpsJob(job: Job, p: Pipeline, version: string | null): string[] {
  const lignes: string[] = [];
  const blocs = job.blocs;
  const gates = blocs.filter((b) => blocParId(b.bloc)?.genre === 'gate');
  const estGate = gates.length === 1 && blocs.length === 1;

  if (estGate) {
    const gate = blocParId(gates[0].bloc)!;
    const args = gate.id === 'semgrep' ? '' : "; args '--entrypoint='";
    lignes.push(`agent { docker { image '${imageGate(gate.id)}'${args} } }`);
  } else if (blocs.some((b) => b.bloc === 'image' || b.bloc === 'deployer' || b.bloc === 'approbation')) {
    // `input` est évalué avant `when` par défaut : sans `beforeInput true`, toute
    // branche demanderait l'approbation de déploiement.
    const aApprobation = blocs.some((b) => b.bloc === 'approbation');
    lignes.push(aApprobation ? "when { beforeInput true; branch 'main' }" : "when { branch 'main' }");
    lignes.push('agent any');
  } else {
    lignes.push(`agent { docker { image '${imageNode(version)}' } }`);
  }

  const image = blocs.find((b) => b.bloc === 'image');
  if (image) {
    lignes.push(`environment { IMAGE = '${echapperGroovy(image.options.registre ?? 'ghcr.io/my-org/my-app')}' }`);
  }
  if (estGate && gates[0].bloc === 'semgrep') {
    lignes.push('environment { HOME = "${WORKSPACE}" }');
  }

  // Bloc « approbation » : une directive `input` au niveau de l'étape (avant
  // `steps`), pas un step — sinon le convertisseur déclaratif la refuse.
  const approbation = blocs.find((b) => b.bloc === 'approbation');
  if (approbation) {
    const message = approbation.options.message ?? 'Vérifier avant de déployer';
    lignes.push('input {');
    lignes.push(`  message '${echapperGroovy(message)}'`);
    lignes.push("  ok 'Deploy'");
    lignes.push('}');
  }

  lignes.push('steps {');
  const etapes: string[] = [];
  for (const pose of blocs) etapes.push(...etapesBloc(pose, blocs));
  for (const e of etapes) lignes.push(indent(1, e));
  lignes.push('}');
  return lignes;
}

function etapesBloc(pose: BlocPose, tous: BlocPose[]): string[] {
  switch (pose.bloc) {
    case 'preparer':
      if (tous.some((b) => b.bloc === 'cache')) {
        return [`cache(caches: [arbitraryFileCache(path: '.npm', cacheValidityDecidingFile: '${pose.options.verrou ?? 'package-lock.json'}')]) {\n  sh 'npm ci --cache .npm --prefer-offline'\n}`];
      }
      return ["sh 'npm ci --cache .npm --prefer-offline'"];
    case 'cache':
      return [];
    case 'lint':
    case 'tests':
    case 'build':
      return [shUtilisateur(pose.options.commande ?? commandeBloc(pose.bloc))];
    case 'matrice':
      return [];
    case 'artefact':
      return [`archiveArtifacts artifacts: '${pose.options.dossier ?? 'dist/'}**', fingerprint: true`];
    case 'image': {
      const registre = pose.options.registre ?? 'ghcr.io/my-org/my-app';
      const hote = registre.split('/')[0];
      return [
        "withCredentials([usernamePassword(credentialsId: 'registry', usernameVariable: 'REG_USER', passwordVariable: 'REG_PASS')]) {",
        `  sh 'echo "$REG_PASS" | docker login ${hote} -u "$REG_USER" --password-stdin'`,
        '}',
        'sh \'docker build -t "$IMAGE:$GIT_COMMIT" .\'',
        'sh \'docker push "$IMAGE:$GIT_COMMIT"\'',
        "sh '''docker inspect --format '{{index .RepoDigests 0}}' \"$IMAGE:$GIT_COMMIT\" > image.txt'''",
        "stash name: 'image', includes: 'image.txt'",
      ];
    }
    case 'approbation':
      // Émise comme directive `input` au niveau de l'étape (corpsJob).
      return [];
    case 'deployer': {
      const deploiement = pose.options.deploiement ?? 'deployment/my-app';
      const conteneur = pose.options.conteneur ?? 'my-app';
      return [
        "unstash 'image'",
        "withKubeConfig([credentialsId: 'kubeconfig']) {",
        `  sh 'kubectl set image ${deploiement} ${conteneur}="$(cat image.txt)"'`,
        `  sh 'kubectl rollout status ${deploiement} --timeout=120s'`,
        '}',
      ];
    }
    case 'gitleaks':
    case 'trivy':
    case 'semgrep':
    case 'hadolint':
      return [shUtilisateur(commandeGate(pose.bloc, pose.options))];
    default:
      return [];
  }
}

function commandeBloc(bloc: string): string {
  const noms: Record<string, string> = { lint: 'npm run lint', tests: 'npm test', build: 'npm run build' };
  return noms[bloc] ?? '';
}

function commandeGate(bloc: string, options: Record<string, string>): string {
  switch (bloc) {
    case 'gitleaks':
      return 'gitleaks git . --redact';
    case 'trivy':
      return `trivy --cache-dir .trivycache fs --scanners vuln,misconfig --severity ${options.gravite ?? 'HIGH,CRITICAL'} --exit-code 1 .`;
    case 'semgrep':
      return `semgrep scan --config ${options.regles ?? 'p/default'} --error --metrics=off .`;
    case 'hadolint':
      return `hadolint ${options.chemin ?? 'Dockerfile'}`;
    default:
      return '';
  }
}

function imageGate(id: string): string {
  const images: Record<string, string> = {
    gitleaks: VERSIONS.conteneurs.gitleaks,
    trivy: VERSIONS.conteneurs.trivy,
    semgrep: VERSIONS.conteneurs.semgrep,
    hadolint: VERSIONS.conteneurs.hadolint,
  };
  return images[id] ?? '';
}
