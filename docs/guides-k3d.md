# Guides : plan k3d

Plan et liens, pas les articles. Liens ouverts le 22/12/2026, tous en 200.

## Format

- **Une page par question**, `/guides/k3d/<slug>/`, et une page d'accueil `/guides/k3d/`.
- Un dossier par guide : `src/guides/k3d/<slug>/guide.fr.md`. Pas de CMS. Un registre dérivé alimente menu, sitemap et `llms.txt`, comme pour les outils.
- En-tête : titre, définition, version de k3d testée, date de relecture, outils liés, FAQ.
- Chaque commande a été lancée par Djihadi ou en CI, avec la version indiquée. Sinon la page ne sort pas.

## Ce que ça apporte au référencement

Un outil répond à « fais-le pour moi », un guide à « comment faire ». Les guides apportent du texte propre au site et mènent aux outils : k3d → `generateur-manifest` → `visualiseur-infra`. Suggestions Google relevées : « installer k3d » 10, « k3d registry » 10, « k3d ingress » 7, « k3d vs kind » 4. « k3d » seul est ambigu : une société porte ce nom.

## Pages

| Ordre | Slug | Question | Contenu attendu | Outil lié |
|---|---|---|---|---|
| 1 | `installer` | Comment installer k3d ? | Docker requis, Linux, WSL, macOS ; vérifier la version | – |
| 2 | `premier-cluster` | Comment créer un cluster ? | Fichier de configuration, conteneurs créés (serveur, agents, load balancer), arrêt et suppression | `generateur-manifest` |
| 3 | `registry-locale` | Comment utiliser mon image locale ? | `k3d image import` ou registry ; erreur `ImagePullBackOff` | `constructeur-pipeline` |
| 4 | `ingress` | Pourquoi mon Ingress ne répond pas ? | Port publié au load balancer, puis Traefik, Service et pod | `visualiseur-infra` |
| 5 | `k3d-kind-minikube` | Lequel choisir ? | Prendre celui qui ressemble à la cible | – |
| 6 | `en-ci` | Comment tester un manifest à chaque PR ? | Cluster jetable en CI | `constructeur-pipeline` |

Les guides 1 à 4 forment le ticket 15. Les 5 et 6 suivent si les premiers sont consultés.

## Matière de départ

Notes de Djihadi, lues dans `A-Djihadi/ai-platform`, `docs/notes-lectures.md`, section 2 : un conteneur par nœud, rôle du load balancer, chemin d'une requête, images locales, limites de k3d. Bonne base pour les guides 2 à 5. Elles ne décrivent pas la création détaillée d'une registry : à tester pour le guide 3. À reformuler sans reprendre les éléments personnels.

## Liens

| Lien | Pour |
|---|---|
| [k3d.io](https://k3d.io/stable/) | 1 |
| [Fichier de configuration](https://k3d.io/stable/usage/configfile/) | 2 |
| [`k3d cluster create`](https://k3d.io/stable/usage/commands/k3d_cluster_create/) | 2 |
| [Plusieurs serveurs](https://k3d.io/stable/usage/multiserver/) | 2 |
| [Registries](https://k3d.io/stable/usage/registries/) | 3 |
| [Importer une image](https://k3d.io/stable/usage/importing_images/) | 3 |
| [Exposer un service](https://k3d.io/stable/usage/exposing_services/) | 4 |
| [Ingress Kubernetes](https://kubernetes.io/docs/concepts/services-networking/ingress/) | 4 |
| [Réseau de k3s](https://docs.k3s.io/networking/networking-services) | 4 |
| [Architecture de k3s](https://docs.k3s.io/architecture) | 2, 5 |
| [kind](https://kind.sigs.k8s.io/) | 5 |
| [Dépôt k3d](https://github.com/k3d-io/k3d), v5.9.0 du 02/06/2026 | tous |
| [Article SUSE : introduction à k3d](https://www.suse.com/blog/introduction-k3d-run-k3s-docker-src/) | 1, 2 ; ancienneté à vérifier |
| [Action `AbsaOSS/k3d-action`](https://github.com/AbsaOSS/k3d-action) | 6 ; **ne pas conseiller** : aucun changement depuis le 05/12/2023. Lancer la commande k3d directement |
