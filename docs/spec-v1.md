# Spec v1.1 : ODT Ops (dépôt `ohdji-tools`)

Relevés du 22/12/2026. Ce qui n'a pas été ouvert ou mesuré est noté « à confirmer ».
Documents liés : [catalogue de blocs](catalogue-blocs.md), [sécurité](securite.md), [dashboard](dashboard.md), [guides k3d](guides-k3d.md), [mentions légales](mentions-legales.md), [ADR](adr/), [tickets](tickets.md), [actions de Djihadi](owner-actions.md).

## 1. Le problème et la réponse

Les boîtes à outils en ligne convertissent : on colle, on copie, on repart sans savoir si le résultat est bon. Les comparateurs de prix d'IA affichent un chiffre sans toujours dire d'où il vient ni quand il a été relevé.

**ODT Ops** (Ohdjitools Ops) est un site gratuit de 21 outils DevOps, IA et automatisation, avec un dashboard comparatif et des guides. Chaque outil donne le résultat, l'explique en français et signale le piège. La pièce maîtresse est un **constructeur visuel de pipelines** : on ajoute des blocs, on obtient le code et le schéma. Tout se passe dans le navigateur : ni compte, ni envoi de données.

### Pour qui

| Public | Ce qu'il vient faire | Ce qui le fait revenir |
|---|---|---|
| **P1. Débutant** : étudiant, développeur qui touche à la prod | Comprendre une ligne de cron, un masque réseau, une erreur YAML | L'explication, pas seulement la réponse |
| **P2. Praticien** : DevOps, SRE, admin système | Vérifier vite sans coller un token ou une config chez un inconnu | Les alertes et l'enchaînement des outils |
| **P3. Utilisateur d'IA qui paie à l'usage** : indépendant, créateur, petite équipe | Savoir combien va coûter un appel ou un agent | Des prix datés et sourcés |

P1 et P3 portent le côté grand public ; P2 donne la crédibilité.

### En quoi ce n'est pas un énième clone

Être en français et tourner dans le navigateur **ne suffit pas** : plusieurs sites le font déjà (section 7). Les différences à tenir :

1. **Expliquer et alerter.** Exemple : un cron qui fixe à la fois le jour du mois et le jour de la semaine s'exécute quand l'un **ou** l'autre correspond. L'outil le dit.
2. **Construire en voyant.** Un clic sur « Ajouter un security gate » met à jour le code et le schéma, pour cinq cibles CI/CD.
3. **Enchaîner.** Un cron se transforme en timer systemd ; un compte de tokens alimente le calcul de coût, puis celui d'un agent.
4. **Dater, sourcer et montrer les désaccords.** Chaque chiffre du dashboard porte sa source et sa date. Si deux sources se contredisent, on l'affiche.
5. **Prouver la confidentialité.** La politique de sécurité du navigateur interdit toute connexion vers un autre site, et un test automatique le vérifie.

## 2. Nom et adresse

Décisions de Djihadi, 22/12/2026 :

- Nom affiché : **ODT Ops**, pour Ohdjitools Ops. Réglage unique `SITE_NAME`.
- Adresse : **`tools.ohdji.dev`**, sans achat de domaine. Réglage unique `SITE_URL`.
- Signature publique : « Djihadi Ahamdy ». Le nom légal ne figure que dans les [mentions légales](mentions-legales.md).

Le référencement compense l'absence de domaine propre : [ADR-0012](adr/0012-referencement-et-reponses-ia.md).

## 3. Choix des outils

**Comment lire la demande.** Je n'ai pas accès à un outil de volumes de recherche. La preuve utilisée est le nombre de suggestions Google (`hl=fr`, `gl=fr`, 10 au maximum) pour la requête citée. Elle montre qu'une requête existe, **pas son volume**. Les téléchargements npm sont ceux de la dernière semaine ; ils mesurent l'usage de la bibliothèque, pas celui d'un site.

Difficulté : S = logique courte ; M = bibliothèque ou règles à intégrer ; L = données ou moteur lourd.

| # | Outil (`slug`) | Public | Preuve de demande | Diff. | Décision |
|---|---|---|---|---|---|
| 1 | Cron expliqué (`cron-explique`) | P1 P2 | « cron expression » 10/10, « crontab » 10/10 ; `cronstrue` 6,3 M/sem. | S | **Retenu, lot 1** |
| 2 | Calculateur CIDR (`calculateur-cidr`) | P1 P2 | « calcul masque sous réseau » 6, « calculateur cidr » 6 | S | **Retenu, lot 1** |
| 3 | Décodeur JWT (`decodeur-jwt`) | P2 | « jwt decode » 10/10 | S | **Retenu, lot 1** |
| 4 | Cron vers timer systemd (`cron-vers-systemd`) | P2 | « systemd timer » 10/10, dont « oncalendar » et « syntax » | M | **Retenu, lot 4** |
| 5 | Coût d'un appel LLM (`cout-appel-llm`) | P3 P2 | « prix api claude » 10/10, « prix api gpt » 10/10 | M | **Retenu, lot 3** |
| 6 | Compteur de tokens (`compteur-tokens`) | P3 | « token counter » 10/10, « compteur de tokens » 2 | M | **Retenu, lot 3** |
| 7 | Coût d'un agent avec cache (`cout-agent`) | P3 P2 | Non mesurée seule ; prolonge le 5 | M | **Retenu, lot 3** |
| 8 | Est-ce que ça tient dans le contexte ? (`fenetre-contexte`) | P3 | « fenêtre de contexte » 10/10 | S | **Retenu, lot 3** |
| 9 | Nettoyeur de prompt (`nettoyeur-prompt`) | P3 | « nettoyer prompt » **0** : pari éditorial | M | **Retenu, lot 3** |
| 10 | Validateur YAML et conversion JSON (`validateur-yaml`) | P1 P2 | « yaml validator » 10/10, « validateur yaml » 10/10 | S | **Retenu, lot 2** |
| 11 | Validateur Kubernetes (`validateur-kubernetes`) | P2 | « kubernetes yaml » 10/10 | L | **Retenu, lot 2** |
| 12 | Analyse de Dockerfile (`analyse-dockerfile`) | P1 P2 | « dockerfile lint » 10/10 ; hadolint 12 598 étoiles | L | **Retenu, lot 4** |
| 13 | docker run vers Compose (`docker-run-vers-compose`) | P1 P2 | « docker run to compose » 10/10 | M | **Retenu, lot 4** |
| 14 | Générateur de workflow GitHub Actions (`generateur-github-actions`) | P1 P2 | « github actions » 10/10, requête large | M | **Absorbé par le 20** : même sortie, deux jeux de modèles à tenir sinon |
| 15 | Calculateur chmod (`calculateur-chmod`) | P1 | « chmod calcul » 10/10 | S | **Retenu, lot 4** |
| 16 | Testeur de regex (`testeur-regex`) | P1 P2 | « regex test » 10/10 | M | **Retenu, lot 4** |
| 17 | Comparateur de textes **et de fichiers** (`comparateur-textes`) | P1 P2 P3 | « comparer deux textes » 10, « comparer deux fichiers » 10 (surtout Excel, Word et PDF), « yaml diff » 10, « json diff » 10, « helm diff » 10 | M | **Retenu, lot 2**, étendu |
| 18 | .env ↔ JSON (`env-json`) | P1 P2 | « env to json » 5 | S | **Retenu, lot 4** |
| 19 | Générateur de .gitignore (`generateur-gitignore`) | P1 | « gitignore generator » 10/10 ; `github/gitignore` 176 655 étoiles | S | **Retenu, lot 4** |
| 20 | Constructeur visuel de pipeline (`constructeur-pipeline`) | P1 P2 | « ci cd pipeline builder » 10, « github actions generator » 10, « gitlab ci generator » 9, « jenkins pipeline generator » 9, « azure pipelines generator » 2 | L | **Retenu, lots 1 et 2** |
| 21 | Générateur de manifest Kubernetes (`generateur-manifest`) | P1 P2 | « kubernetes yaml generator » 6, « kubernetes manifest generator » 2, « générateur manifest kubernetes » **0** | M | **Retenu, lot 2** |
| 22 | Manifest ou Compose vers schéma (`visualiseur-infra`) | P1 P2 | « kubernetes diagram » 10, « schéma kubernetes » 10, « docker compose visualizer » 4, « kubernetes manifest visualizer » **0** | L | **Retenu, lot 2** |
| – | Formateur JSON | tous | « json formatter » 9 | S | Écarté : saturé ; le 10 couvre le besoin |
| – | Base64, UUID, mots de passe | tous | 10/10 chacun | S | Écartés : saturés, rien à expliquer de plus |
| – | Convertisseur d'horodatage | P1 P2 | « timestamp convertisseur » 3 | S | Écarté en v1, premier candidat après la v1 |
| – | Générateur nginx | P2 | 10/10, dont « mozilla » | L | Écarté : Mozilla est déjà la référence |
| – | Image, PDF, audio, vidéo | grand public | Cœur des Jellykit | L | Écarté : hors niche |
| – | Outil qui appelle un LLM | P3 | – | L | Écarté : impose un backend et un budget |

**Total : 21 outils** : 18 des 19 premiers, plus les 20, 21 et 22. Soit 14 DevOps (1 à 3, 10 à 13, 15 à 19, 21, 22), 5 IA (5 à 9), 2 automatisation (4 et 20).

**Guides k3d** : une section, pas un outil. « installer k3d » 10, « k3d registry » 10, « k3d ingress » 7. [Plan](guides-k3d.md).

Une suggestion comptée peut viser autre chose : « gitlab ci generator » renvoie surtout à la génération de changelog ou de SBOM. Les chiffres montrent un intérêt voisin, pas une demande exacte.

### Ordre des lots

| Lot | Contenu |
|---|---|
| **1. En ligne, avec la pièce maîtresse** | Fondation, dépôt sûr, référencement, `cron-explique`, `calculateur-cidr`, `decodeur-jwt`, brique graphe, **constructeur GitHub Actions et GitLab CI** |
| **2. Constructeurs complets et Kubernetes** | Azure, Jenkins et shared library ; `generateur-manifest`, `visualiseur-infra`, `validateur-yaml`, `validateur-kubernetes`, comparateur étendu, guides k3d |
| **3. IA et données** | Relevés de prix, dashboard LLM, 5 outils IA, rafraîchissement |
| **4. Comparatifs et outils courants** | VPS, observabilité, 7 outils |

Le constructeur entre au lot 1 : c'est la pièce que Djihadi veut montrer tôt. Je n'ai pas cherché s'il existe des constructeurs concurrents : à confirmer avant d'en faire un argument. Deux technos suffisent à prouver que le modèle est indépendant de la cible. Le prix à payer : les outils de coût IA passent au lot 3.

## 4. Comportement attendu

### Commun à tous

- Un exemple prérempli : la page montre un résultat dès l'arrivée.
- Le résultat se met à jour pendant la frappe. Un bouton copie chaque sortie.
- Une erreur dit quoi corriger, avec la ligne quand elle existe. Jamais de page vide.
- Sous l'outil : explication courte, pièges fréquents, sources, 2 à 4 outils liés.
- Rien de ce qui est saisi n'est envoyé, conservé, ni placé dans l'URL. Seul « Ouvrir dans… » transmet un texte à un autre outil, une fois, à la demande ([ADR-0011](adr/0011-securite.md)).
- Un avertissement visible sur les outils qui peuvent recevoir un secret.
- Utilisable au clavier et sur mobile (360 px de large).

### Règles propres à chaque outil

| Outil | Résultat et alertes | Limite affichée |
|---|---|---|
| `cron-explique` | Phrase en français, 5 prochaines exécutions dans le fuseau choisi. Alertes : jour du mois **et** jour de semaine ; heure sautée ou doublée au changement d'heure | Cron Unix à 5 champs ; Quartz refusé avec un message clair |
| `calculateur-cidr` | Réseau, masque, diffusion, plage, nombre d'hôtes, découpage. Cas /31 et /32 traités | IPv4 en v1 |
| `decodeur-jwt` | En-tête, contenu, dates lisibles. Alertes : `alg: none`, expiré, pas d'expiration | « Signature **non vérifiée** » toujours visible ; le mot « valide » est interdit |
| `cron-vers-systemd` | Fichiers `.service` et `.timer`, commandes d'activation | `@reboot` devient `OnBootSec` ; sémantique à relire avant usage |
| `cout-appel-llm` | Coût par appel et par mois, avec cache et palier long contexte, en $ et en € | Prix catalogue hors taxes, date et statut de chaque prix |
| `compteur-tokens` | Compte exact pour les modèles OpenAI pris en charge ; estimation signalée pour les autres | Voir l'encadré ci-dessous |
| `cout-agent` | Coût d'une boucle de N tours, avec et sans cache, courbe par tour | Suppose que le cache est toujours trouvé |
| `fenetre-contexte` | Part du contexte occupée par modèle, place restante pour la réponse | Hérite de la précision du compteur |
| `nettoyeur-prompt` | Masque clés, tokens, e-mails, IP ; retire espaces et caractères invisibles ; montre le différentiel | « Aide, pas une garantie » : une détection par motifs peut rater un secret |
| `validateur-yaml` | Erreur avec ligne et colonne, conversion JSON. Alertes : clé dupliquée, `yes`/`no`/`on` selon YAML 1.1 ou 1.2 | Multi-documents acceptés |
| `validateur-kubernetes` | Champs inconnus ou manquants par document, version de Kubernetes au choix | Types courants seulement ; les CRD sont signalées « non vérifiées » |
| `analyse-dockerfile` | 12 règles maison : image sans tag ou digest, root, secret dans `ENV`, cache apt, `ADD` inutile, etc. | N'est pas hadolint ; lien vers lui pour la CI |
| `docker-run-vers-compose` | Fichier Compose, liste des options non converties | Jamais d'option perdue en silence |
| `calculateur-chmod` | Octal ↔ symbolique, phrase par rôle. Alertes : 777, setuid, setgid | – |
| `testeur-regex` | Correspondances et groupes ; arrêt après le délai maximal | Moteur JavaScript uniquement, c'est écrit |
| `comparateur-textes` | Deux textes collés ou deux fichiers déposés. Différences par ligne et par mot. Pour YAML et JSON : chemins ajoutés, retirés, modifiés, ordre des clés ignoré | Texte, YAML, JSON ; Excel, Word et PDF refusés avec un message clair |
| `env-json` | Conversion dans les deux sens. Alertes : clé dupliquée, guillemets, valeur qui ressemble à un secret | – |
| `generateur-gitignore` | Fusion de modèles sans doublons | Modèles `github/gitignore` (CC0-1.0), copie datée |
| `constructeur-pipeline` | Blocs → code de la techno choisie et schéma cliquable, en direct. 15 blocs, 5 cibles : [catalogue](catalogue-blocs.md) | Code contrôlé dans sa forme, pas exécuté ; blocs non pris en charge signalés |
| `generateur-manifest` | Deployment, Service, Ingress ; options probes, ressources, HPA, ConfigMap, PVC. Schéma et validation sur la même page, copier, « Ouvrir dans… ». [Référence](references/application.k8s.yaml) | Une application par manifest ; un Secret est cité par son nom, jamais saisi |
| `visualiseur-infra` | Ressources Kubernetes ou services Compose et leurs liens ; liens cassés en évidence. Export SVG, PNG, Mermaid | 300 nœuds ; modèles Helm et Kustomize non rendus ; valeurs de Secret masquées |

> **Compteur de tokens : ce qu'on peut promettre.** `gpt-tokenizer` 4.1.2 (MIT) annonce GPT-5, GPT-4.1, GPT-4o, série o et gpt-oss. Son README ne cite pas GPT-6 : « à vérifier » tant qu'une source ne le confirme pas. Pour Claude, Anthropic documente un [comptage par API](https://platform.claude.com/docs/en/build-with-claude/token-counting), donc avec une clé : on affiche une **estimation**. Même traitement pour les autres fournisseurs. Les tokenizers publics de DeepSeek et Qwen pèsent environ 2 Mo compressés chacun : repoussés en v1.1.

## 5. Architecture en bref

Un outil est un **module profond** : une description et une fonction pure. L'interface, le menu, le sitemap et le compteur d'outils en sont dérivés.

```ts
interface Outil {
  slug: string; titre: string; resume: string
  famille: 'devops' | 'ia' | 'automatisation'
  publics: ('P1' | 'P2' | 'P3')[]
  champs: Champ[]            // describes the form, including the example value
  lies: string[]             // slugs of related tools
  executer(entree: Entree, ctx: Contexte): Promise<Resultat>
}
// Builders follow a second contract, Constructeur<M>: see ADR-0008.
interface Contexte { maintenant: Date; donnees: DonneesSite }   // injected, never read globally
type Resultat =
  | { ok: true; sorties: Sortie[]; alertes: Alerte[] }
  | { ok: false; erreur: { message: string; ligne?: number; colonne?: number } }
type Sortie =
  | { type: 'phrase'; titre: string; texte: string }
  | { type: 'code'; titre: string; langage: string; texte: string; fichier?: string }
  | { type: 'tableau'; titre: string; colonnes: string[]; lignes: string[][] }
  | { type: 'graphe'; titre: string; graphe: Graphe }   // ADR-0007
  | { type: 'segments'; titre: string; segments: { texte: string; marque?: 'ajout' | 'retrait' | 'trouve' }[] }
interface Alerte { niveau: 'info' | 'attention' | 'danger'; message: string }
```

- **Un dossier par outil** : `src/outils/<slug>/` contient `outil.ts`, `fiche.fr.md`, `outil.test.ts`. Le registre `src/outils/index.ts` les découvre tout seul ; aucune liste à tenir à la main.
- **Un rendu par contrat** : `src/ui/` affiche les `Champ` et les `Sortie`, `src/ui/constructeur/` compose les blocs. Un outil n'écrit pas de HTML.
- **Une brique graphe partagée** : `src/lib/graphe/` ([ADR-0007](adr/0007-rendu-des-schemas.md)).
- **Un seul lieu d'exécution** : un Web Worker, arrêté après 2 s. Une regex explosive ne fige donc pas la page.
- **Horloge et données injectées** par `Contexte`, ce qui rend les tests reproductibles.
- **Pas d'évaluation de code** : la politique de sécurité interdit `unsafe-eval`. Ajv, qui génère du code, est donc compilé au moment du build.

Détails : [ADR-0001](adr/0001-site-statique-sans-backend.md) et [ADR-0002](adr/0002-outil-module-profond.md).

## 6. Tests

Deux niveaux, pas plus :

1. **`executer()`** (Vitest) : entrée → résultat, avec les vecteurs de [tickets.md](tickets.md). Aucun test sur les fonctions internes.
2. **Le site construit** (Playwright, sur l'image servie) : parcours, en-têtes de sécurité, absence de requête externe, accessibilité, pages sans JavaScript.

**Fixtures réelles**, copiées avec leur licence, leur URL et leur commit dans `tests/fixtures/SOURCES.md` :

| Dépôt | Licence | Commit | Fichiers |
|---|---|---|---|
| `GoogleCloudPlatform/microservices-demo` | Apache-2.0 | `93bf5296` | `release/kubernetes-manifests.yaml` |
| `docker/awesome-compose` | CC0-1.0 | `2fee7d3e` | `nginx-golang-postgres/compose.yaml`, `wordpress-mysql/compose.yaml` |
| `actions/starter-workflows` | MIT | `e3c451d6` | `ci/node.js.yml`, `ci/docker-publish.yml` |
| `microsoft/azure-pipelines-yaml` | MIT | `d5eca15f` | `templates/node.js.yml` |
| `jenkins-docs/simple-node-js-react-npm-app` | MIT | `54800b77` | `jenkins/Jenkinsfile` |

Les trois derniers servent de comparaison pour les générateurs, puisqu'aucun pipeline n'est lu en v1.

Le script de données a son propre test, sur des réponses d'API enregistrées.

## 7. Écarts au brief

| Affirmation du brief | Constat | Conséquence |
|---|---|---|
| Les 5 Jellykit : 924, 754, 555, 548 outils, et .live | Confirmé pour [924](https://thejellykit.com/), [555](https://jellykit.ai/) et [548](https://jellykit.me/). [jellykit.space](https://www.jellykit.space/) affiche « 750+ » ; je n'ai pas compté. `jellykit.dev` et `jellykit.site` répondent aussi | Généraliste saturé : confirmé |
| « 100 % dans le navigateur » | Pas partout : [jellykit.live](https://www.jellykit.live/) dit envoyer une image à Cloudflare, avec accord, pour un outil | Notre promesse doit être prouvée par un test |
| La niche DevOps est une piste libre | **À nuancer.** thejellykit.com a déjà cron, CIDR, chmod, JWT, YAML, docker run vers Compose, .gitignore et compteur de tokens | La liste d'outils ne différencie pas ; l'explication, si |
| Le français d'abord démarque | **Faux seul.** [OpenReplay](https://openreplay.com/fr/tools/), [Toova](https://toova.dev/fr/), [Awesome Toolkit](https://awesome-toolkit.com/fr/), [clic.tools](https://www.clic.tools/fr/categories/developpeur/) proposent cron, CIDR et JWT en français ; IT-Tools a une interface française | Français conservé, mais ce n'est pas l'argument |
| Un dashboard que les clones n'ont pas | Pas vu sur les pages Jellykit consultées. Mais le prix des LLM en français existe : [Koïno](https://www.koino.fr/outils/cout-api-llm) (17 modèles, cache, euros, daté et sourcé), [aipricecompare](https://aipricecompare.org/fr/api/) | Notre apport : historique public, désaccords visibles, coût d'un agent, VPS et observabilité au même endroit |
| `tools.ohdji.dev` : joker DNS probable | **Confirmé** : `zzz-random.ohdji.dev` résout vers 217.182.171.41. Traefik répond 404 et le certificat n'est pas encore valide pour ce nom | Aucun DNS à créer |
| Compteur « multi-modèles » | Exact pour OpenAI seulement (section 4) | Le mot « estimation » est obligatoire ailleurs |
| Nettoyage de prompt | Aucune suggestion Google | Gardé comme pari, recentré sur le masquage de secrets |

### Écarts de la v1.1

| Demande | Constat | Conséquence |
|---|---|---|
| Un même pipeline pour toutes les technos | Jenkins déclaratif n'accepte pas un graphe libre | Étapes successives, jobs parallèles ; dépendances libres hors v1 |
| 15 blocs partout | CodeQL ne sort que pour GitHub Actions en v1 | Alerte et remplaçant proposé |
| Du code prêt à lancer | Les validateurs contrôlent la forme. Secrets, registres et cluster restent à régler par l'utilisateur | Liste « À régler chez toi » sous chaque code |
| Versions toujours à jour | Les SHA et digests vieillissent dès leur publication | Date affichée ; coût d'entretien régulier, le plus lourd du projet |
| Glisser-déposer | Peu pratique sur mobile et au clavier | Boutons équivalents partout |
| Import d'un pipeline | Jenkinsfile est du Groovy : non lisible sans interpréteur | Hors v1 ([ADR-0009](adr/0009-modele-de-pipeline.md)) |
| Schéma d'infra complet | Helm, Kustomize et opérateurs créent des ressources invisibles dans le YAML | On ne montre que le texte collé, et on le dit |
| Comparer deux fichiers | Les recherches visent surtout Excel, Word et PDF | Titre précis : texte, YAML, JSON |
| Licence qui oblige à le nommer | Aucune licence libre courante n'impose un nom à l'écran | Nom gardé dans les copies ([ADR-0010](adr/0010-licences.md)) |
| FAQ, HowTo, `llms.txt` | Peu ou pas d'effet dans Google, selon Google | Faits car presque gratuits, sans promesse ([ADR-0012](adr/0012-referencement-et-reponses-ia.md)) |
| « Être sûr de la sécurité » | Aucun contrôle ne donne une certitude | Preuves automatiques et limites écrites ([securite.md](securite.md)) |

## 8. Liens avec ohdji_dev

La mémoire de la flotte (banque `djihadi`, 17 et 22/12/2026) indique que la recommandation d'outil avec 3 cas d'usage et le récit personnel marchent, et que la news reformulée échoue. Chaque ligne part donc d'une situation vécue ou testable. À ne raconter à la première personne que si c'est arrivé.

| Outil | Angle du post |
|---|---|
| `cron-explique` | Le cron du « 1er du mois et lundi » qui tourne bien plus souvent que prévu |
| `calculateur-cidr` | Un /24 découpé pour un petit cluster, en trois cas |
| `decodeur-jwt` | Ce que n'importe qui peut lire dans ton token |
| `cron-vers-systemd` | J'ai remplacé un cron par un timer : ce que j'y gagne |
| `cout-appel-llm` | Le même prompt chiffré sur plusieurs modèles |
| `compteur-tokens` | Le même texte en français et en anglais : qui coûte le plus ? |
| `cout-agent` | Pourquoi le tour 30 d'un agent coûte plus que le tour 1 |
| `fenetre-contexte` | Est-ce que ton dépôt tient dans la fenêtre du modèle ? |
| `nettoyeur-prompt` | Trois choses à masquer avant de coller un log dans une IA |
| `validateur-yaml` | Le `no` de la Norvège qui devient `false` |
| `validateur-kubernetes` | La faute d'indentation qu'on cherche trop longtemps |
| `analyse-dockerfile` | J'ai passé mes propres Dockerfile à l'analyse |
| `docker-run-vers-compose` | La commande du README transformée en Compose propre |
| `constructeur-pipeline` | Un workflow sûr par défaut : les trois lignes qu'on oublie |
| `calculateur-chmod` | Arrête le 777 : trois cas, trois bons droits |
| `testeur-regex` | La regex qui bloque un serveur |
| `comparateur-textes` | Ce que l'IA a vraiment changé dans ton texte |
| `env-json` | Le `.env` presque commité, et comment l'éviter |
| `generateur-gitignore` | Le premier fichier à créer dans un dépôt |
| `generateur-manifest` | Un manifest minimal : les cinq lignes de sécurité qu'on oublie |
| `visualiseur-infra` | Le Service qui ne pointe vers aucun pod |

Le dashboard ajoute un rendez-vous : « ce qui a changé de prix », tiré de l'historique Git.

## 9. Hors périmètre v1

Import ou exécution de pipelines (détail dans le [catalogue](catalogue-blocs.md)), compte, backend, appel à un LLM, publicité, mode hors ligne, anglais, partage par lien, API publique, extension de navigateur.

## 10. Mesure du succès

Pas d'objectif de trafic chiffré : aucune base ne permet d'en fixer un. Relevé 90 jours après la mise en ligne :

- impressions et clics par page dans la Search Console ;
- pages vues par outil dans les journaux nginx sans IP ([ADR-0005](adr/0005-mesure-sans-traceur.md)) ;
- âge maximal des données du dashboard et du catalogue de blocs ;
- 10 questions types posées à trois moteurs IA : ODT Ops est-il cité ?

Règle de décision : la v1.1 développe la famille d'outils la plus consultée. Un outil sans aucune impression à 90 jours est réécrit ou retiré.
