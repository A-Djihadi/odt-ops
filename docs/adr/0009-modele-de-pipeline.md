# ADR-0009 : Un modèle de pipeline, un générateur par techno

Statut : proposé, 22/12/2026

## Contexte
Cinq cibles : GitHub Actions, GitLab CI, Azure Pipelines, Jenkinsfile déclaratif, Jenkins shared library. Changer de cible doit régénérer le code depuis le même modèle. L'outil **construit** ; il ne lit ni n'exécute de pipeline.

Un graphe de jobs totalement libre ne convient pas : Jenkins déclaratif s'écrit en étapes successives, avec du parallèle à l'intérieur.

## Décision

```ts
interface Pipeline { projet: Projet; etapes: Etape[] }                 // stages run in order
interface Projet   { langage: 'node' | 'python' | 'java'; version: string; branche: string }
interface Etape    { id: string; titre: string; jobs: Job[] }          // jobs run in parallel
interface Job      { id: string; titre: string; versions?: string[]; blocs: BlocPose[] }  // blocks run in order
interface BlocPose { id: string; bloc: string; options: Record<string, string> }
```

- **Les dépendances ne sont pas saisies** : un job attend tous les jobs de l'étape précédente. Le schéma et le code dérivent de cette seule règle.
- **Un générateur par techno**, `src/outils/constructeur-pipeline/cibles/<techno>.ts`, avec une seule fonction : `(p: Pipeline) => Resultat`.
- **Un bloc non pris en charge n'est jamais retiré en silence** : il reste dans le modèle et dans le schéma avec une alerte, et la génération dit pourquoi il manque au code.
- **Les contrôles de sécurité sont des conteneurs** (image, digest, commande). La même définition sert aux cinq cibles : une ligne de catalogue, pas cinq plugins.
- L'image Docker passe d'un job à l'autre par son **digest**, dans un artefact `image.txt`, jamais par un tag recalculé.
- Versions, SHA et digests vivent dans `data/catalogue/versions.json`, avec source et date.

### Règles apprises en validant les références
Les fichiers de [`docs/references/`](../references/) ont été passés dans les validateurs le 22/12/2026.

| Techno | Validateur | Résultat |
|---|---|---|
| GitHub Actions | `actionlint` 1.7.12 et `zizmor` 1.33.1 (hors ligne) | Accepté |
| GitLab CI | Schéma JSON de l'éditeur GitLab | Accepté après correction |
| Azure Pipelines | Schéma de l'extension VS Code de Microsoft, expressions régulières retirées | Accepté après correction |
| Jenkinsfile | Validateur déclaratif d'un Jenkins 2.580.3 réel | Accepté après correction |

Ces validateurs contrôlent la **forme**. Aucun pipeline n'a été exécuté.

- Jenkins refuse `matrix` dans `parallel` : on écrit une branche par version.
- GitLab réserve le nom `image` : tout nom de job réservé reçoit un suffixe.
- GitHub n'a pas de bloc d'approbation : elle devient l'`environment` du job suivant, et les relecteurs se règlent dans le dépôt. Avec GitHub Free, cette règle n'existe que pour les [dépôts publics](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments).
- Azure exige un job `pool: server` pour `ManualValidation@1`.
- Une shared library ne peut contenir qu'un `pipeline` **entier**, dans `vars/*.groovy` et dans une méthode `call` ([doc](https://www.jenkins.io/doc/book/pipeline/shared-libraries/)). Cette cible enveloppe donc la sortie Jenkinsfile et ajoute le fichier d'appel ; elle n'a pas de générateur à elle.

### Saisies de l'utilisateur
Une valeur saisie finit dans du YAML, du Groovy ou du shell. Les noms suivent une liste blanche de caractères. Le YAML est écrit par la bibliothèque `yaml`, jamais par concaténation. Groovy et shell ont chacun une fonction d'échappement testée.

## Importer un pipeline existant : pas maintenant
- **GitHub et GitLab, en lecture seule vers un schéma** : utile, faisable en YAML, après la v1 et si la page est consultée.
- **Azure** : les modèles externes et expressions rendent le schéma partiel.
- **Jenkinsfile** : non. C'est du Groovy ; le lire correctement demande un interpréteur.
- **Revenir du code aux blocs** : non. Tout ce que le modèle ignore serait perdu.

S'il est fait, ce sera un lecteur par techno vers `Graphe` (ADR-0007), sans passer par `Pipeline`.

## Écarté
- **Graphe de jobs libre** : perd Jenkins et complique l'écran.
- **Un plugin par contrôle et par techno** : quatre fois plus de sources à suivre. L'action officielle de gitleaks a en plus sa propre [licence d'utilisation](https://github.com/gitleaks/gitleaks-action/blob/master/LICENSE.txt), alors que l'outil est MIT.
