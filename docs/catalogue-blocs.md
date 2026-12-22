# Constructeur de pipeline : catalogue de blocs v1

Relevé le 22/12/2026. Modèle et règles : [ADR-0009](adr/0009-modele-de-pipeline.md). Écran : [ADR-0008](adr/0008-constructeur-visuel.md).

**Les snippets de référence sont les quatre fichiers ci-dessous**, pas ce tableau. Ils décrivent le même pipeline et ont passé le validateur de leur techno, sans être exécutés.

| Techno | Fichier |
|---|---|
| GitHub Actions | [pipeline.github.yml](references/pipeline.github.yml) |
| GitLab CI | [pipeline.gitlab-ci.yml](references/pipeline.gitlab-ci.yml) |
| Azure Pipelines | [pipeline.azure.yml](references/pipeline.azure.yml) |
| Jenkins | [pipeline.Jenkinsfile](references/pipeline.Jenkinsfile) |
| Jenkins shared library | Le Jenkinsfile, enveloppé dans `vars/<nom>.groovy` ; aucune référence validée, **à vérifier** au ticket 11 |

## Les 15 blocs

« GH », « GL », « AZ », « JK » : les quatre technos. Entre parenthèses, le job à lire dans la référence.

| # | Bloc | Options | GH | GL | AZ | JK |
|---|---|---|---|---|---|---|
| 1 | **Préparer** (`lint`) | Langage, version | `actions/checkout` v7.0.1, `setup-node` v7.2.0 | `image: node` | `checkout`, `UseNode@1` | `agent { docker }` |
| 2 | **Cache** (`lint`) | Fichier de verrouillage | `cache:` de `setup-node` | `cache:key:files` | `Cache@2` | `cache()`, plugin `jobcacher` |
| 3 | **Lint** (`lint`) | Commande | `run` | `script` | `script` | `sh` |
| 4 | **Tests** (`tests`) | Commande | `run` | `script` | `script` | `sh` |
| 5 | **Matrice de versions** (`tests`) | 2 à 5 versions | `strategy.matrix` | `parallel:matrix` | `strategy: matrix` | Une branche `parallel` par version |
| 6 | **Build** (`build`) | Commande | `run` | `script` | `script` | `sh` |
| 7 | **Artefact** (`build`) | Nom, dossier | `upload-artifact` v7.0.2, `download-artifact` v8.0.2 | `artifacts:paths` | `PublishPipelineArtifact@1`, `DownloadPipelineArtifact@2` | `archiveArtifacts`, `stash` |
| 8 | **Image Docker** (`image`) | Registre, nom | `docker/login-action` v4.8.0, `docker build` | `docker:29-dind` | `Docker@2`, `docker build` | `withCredentials`, `docker build` |
| 9 | **Security gate : secrets** (`gitleaks`) | – | conteneur | conteneur | conteneur | conteneur |
| 10 | **Security gate : dépendances et configuration** (`trivy`) | Gravité | conteneur | conteneur | conteneur | conteneur |
| 11 | **Security gate : code** (`semgrep`) | Jeu de règles | conteneur | conteneur | conteneur | conteneur |
| 12 | **Security gate : Dockerfile** (`hadolint`) | Chemin | conteneur | conteneur | conteneur | conteneur |
| 13 | **Security gate : CodeQL** (`codeql`) | Langage | `codeql-action` v4.39.7 | Non pris en charge | Non pris en charge en v1 | Non pris en charge |
| 14 | **Approbation manuelle** (`deploy`) | Message | `environment` du job suivant | `when: manual` | `ManualValidation@1` | `input` |
| 15 | **Déployer sur Kubernetes** (`deploy`) | Déploiement, conteneur | `kubectl` | `alpine/kubectl:1.38.0` | `Kubernetes@1`, `kubectl` | `withKubeConfig`, `kubectl` |

Dans l'écran, les blocs 9 à 13 sont **un seul bouton « Ajouter un security gate »**, qui demande quel outil. Un bloc non pris en charge propose un remplaçant : Semgrep pour CodeQL.

Python et Java suivent la même forme (`setup-python` v7.1.0, `setup-java` v6.3.0, `UsePythonVersion@0`). Leurs références restent à écrire et à valider aux tickets 6, 7, 10 et 11 ; la tâche Java d'Azure est **à vérifier**.

## Les security gates sont des conteneurs

| Outil | Image | Digest | Licence de l'outil | Essai |
|---|---|---|---|---|
| gitleaks | `zricethezav/gitleaks:v8.30.1` | `sha256:c00b6bd0…` | MIT | Lancé sur ce dépôt : code 0 |
| Trivy | `aquasec/trivy:0.77.0` | `sha256:6c905f47…` | Apache-2.0 | Lancé : a bloqué une première version de notre manifest, code 0 après correction |
| Semgrep | `semgrep/semgrep:1.190.0` | `sha256:7addb2e7…` | LGPL-2.1 | Lancé : code 0 ; règles téléchargées à l'exécution |
| hadolint | `hadolint/hadolint:v2.17.0-alpine` | `sha256:4bddb3df…` | GPL-3.0, outil lancé et non copié | Lancé : code 0 |

Digests complets dans les références. `data/catalogue/versions.json` en deviendra la seule source.

## Sources officielles

| Techno | Pages ouvertes |
|---|---|
| GitHub Actions | [Syntaxe](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax), [environnements](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) ; versions et SHA lus par l'API GitHub dans chaque dépôt |
| GitLab CI | [Syntaxe](https://docs.gitlab.com/ci/yaml/), [cache](https://docs.gitlab.com/ci/caching/), [artefacts](https://docs.gitlab.com/ci/jobs/job_artifacts/), [images Docker](https://docs.gitlab.com/ci/docker/using_docker_build/) |
| Azure Pipelines | [`UseNode@1`](https://learn.microsoft.com/en-us/azure/devops/pipelines/tasks/reference/use-node-v1?view=azure-pipelines) (remplace `NodeTool@0`, déprécié), [`Cache@2`](https://learn.microsoft.com/en-us/azure/devops/pipelines/tasks/reference/cache-v2?view=azure-pipelines), [`PublishPipelineArtifact@1`](https://learn.microsoft.com/en-us/azure/devops/pipelines/tasks/reference/publish-pipeline-artifact-v1?view=azure-pipelines), [`Docker@2`](https://learn.microsoft.com/en-us/azure/devops/pipelines/tasks/reference/docker-v2?view=azure-pipelines), [`ManualValidation@1`](https://learn.microsoft.com/en-us/azure/devops/pipelines/tasks/reference/manual-validation-v1?view=azure-pipelines). [`DownloadPipelineArtifact@2`](https://learn.microsoft.com/en-us/azure/devops/pipelines/tasks/reference/download-pipeline-artifact-v2?view=azure-pipelines), [`Kubernetes@1`](https://learn.microsoft.com/en-us/azure/devops/pipelines/tasks/reference/kubernetes-v1?view=azure-pipelines) |
| Jenkins | [Syntaxe](https://www.jenkins.io/doc/book/pipeline/syntax/), [Docker](https://www.jenkins.io/doc/book/pipeline/docker/), [shared libraries](https://www.jenkins.io/doc/book/pipeline/shared-libraries/), [`input`](https://www.jenkins.io/doc/pipeline/steps/pipeline-input-step/) |

Plugins Jenkins à annoncer à l'utilisateur, versions lues dans le centre de mises à jour : [`docker-workflow`](https://plugins.jenkins.io/docker-workflow/) 711.v9a_769b_0e1007, [`jobcacher`](https://plugins.jenkins.io/jobcacher/) 847.v4db_09c58b_7b_3, [`kubernetes-cli`](https://plugins.jenkins.io/kubernetes-cli/) 1.375.v8001982544ba, `credentials-binding` 728.v902a_273b_8947, `git` 5.11.1, `workflow-aggregator` 608.v67378e9d3db_1.

## Modèles de départ

- **Site ou API Node** : la référence complète.
- **API Python** et **service Java** : même structure, commandes du langage.
- **Image Docker seule** : blocs 1, 8, 9, 10 et 12.

Ils remplacent les trois modèles prévus pour `generateur-github-actions`.

## Hors v1

- Import d'un pipeline existant (ADR-0009).
- Dépendances libres entre jobs, conditions personnalisées, déclencheurs autres que PR et branche principale.
- **Analyse Trivy de l'image avant son envoi** : le passage de l'image d'un job à l'autre diffère trop selon la techno. L'outil l'indique ; le bloc 10 contrôle les dépendances et la configuration.
- Déploiement par Helm, ArgoCD, SSH ou vers un cloud.
- Notifications, publication de paquets, signature et SBOM.
- CircleCI, Bitbucket, Tekton.
