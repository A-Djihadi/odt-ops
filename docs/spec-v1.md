# Spec v1 : Ops en clair (nom de travail `ohdji-tools`)

Relevés du 22/12/2026. Ce qui n'a pas été ouvert ou mesuré est noté « à confirmer ».
Documents liés : [dashboard](dashboard.md), [ADR](adr/), [tickets](tickets.md), [actions de Djihadi](owner-actions.md).

## 1. Le problème et la réponse

Les boîtes à outils en ligne convertissent : on colle, on copie, on repart sans savoir si le résultat est bon. Les comparateurs de prix d'IA affichent un chiffre sans toujours dire d'où il vient ni quand il a été relevé.

**Ops en clair** est un site gratuit de 19 outils DevOps, IA et automatisation, avec un dashboard comparatif. Chaque outil donne le résultat, l'explique en français et signale le piège. Tout se passe dans le navigateur : ni compte, ni envoi de données.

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
2. **Enchaîner.** Un cron se transforme en timer systemd ; un compte de tokens alimente le calcul de coût, puis celui d'un agent.
3. **Dater, sourcer et montrer les désaccords.** Chaque chiffre du dashboard porte sa source et sa date. Si deux sources se contredisent, on l'affiche.
4. **Prouver la confidentialité.** La politique de sécurité du navigateur interdit toute connexion vers un autre site, et un test automatique le vérifie.

## 2. Nom

Disponibilité relevée par RDAP (`pubapi.registry.google` pour .dev, `rdap.nic.fr` pour .fr) et par `whois` pour le .fr. Un domaine absent du registre peut quand même être réservé ou premium : prix et disponibilité réelle à confirmer chez le registrar.

| Option | .dev | .fr | Pour | Contre |
|---|---|---|---|---|
| **Ops en clair** (recommandé) | `opsenclair.dev` absent du registre | `opsenclair.fr` absent du registre | Dit la promesse : expliquer simplement | « En clair » évoque aussi un secret non chiffré ; « ops » parle moins à P3 |
| Boîte à Ops | `boiteaops.dev` absent du registre | `boiteaops.fr` absent du registre | Comprise tout de suite | Accents et espaces perdus dans l'URL |
| Ohdji Tools | `ohdjitools.dev` absent du registre | `ohdjitools.fr` absent du registre | Renforce le compte ohdji_dev | Ne dit pas ce que fait le site |

Écartés, car le .dev est pris : opskit, kitops, devopskit, atelierops, promptops.

**La v1 sort sur `tools.ohdji.dev`, sans achat.** Le nom affiché et l'adresse sont deux réglages uniques (`SITE_NAME`, `SITE_URL`), donc modifiables sans toucher aux pages.

## 3. Choix des outils

**Comment lire la demande.** Je n'ai pas accès à un outil de volumes de recherche. La preuve utilisée est le nombre de suggestions Google (`hl=fr`, `gl=fr`, 10 au maximum) pour la requête citée. Elle montre qu'une requête existe, **pas son volume**. Les téléchargements npm sont ceux de la dernière semaine ; ils mesurent l'usage de la bibliothèque, pas celui d'un site.

Difficulté : S = logique courte ; M = bibliothèque ou règles à intégrer ; L = données ou moteur lourd.

| # | Outil (`slug`) | Public | Preuve de demande | Diff. | Décision |
|---|---|---|---|---|---|
| 1 | Cron expliqué (`cron-explique`) | P1 P2 | « cron expression » 10/10, « crontab » 10/10 ; `cronstrue` 6,3 M/sem. | S | **Retenu, lot 1** |
| 2 | Calculateur CIDR (`calculateur-cidr`) | P1 P2 | « calcul masque sous réseau » 6, « calculateur cidr » 6 | S | **Retenu, lot 1** |
| 3 | Décodeur JWT (`decodeur-jwt`) | P2 | « jwt decode » 10/10 | S | **Retenu, lot 1** |
| 4 | Cron vers timer systemd (`cron-vers-systemd`) | P2 | « systemd timer » 10/10, dont « oncalendar » et « syntax » | M | **Retenu, lot 1** |
| 5 | Coût d'un appel LLM (`cout-appel-llm`) | P3 P2 | « prix api claude » 10/10, « prix api gpt » 10/10 | M | **Retenu, lot 1** |
| 6 | Compteur de tokens (`compteur-tokens`) | P3 | « token counter » 10/10, « compteur de tokens » 2 | M | **Retenu, lot 2** |
| 7 | Coût d'un agent avec cache (`cout-agent`) | P3 P2 | Non mesurée seule ; prolonge le 5 | M | **Retenu, lot 2** |
| 8 | Est-ce que ça tient dans le contexte ? (`fenetre-contexte`) | P3 | « fenêtre de contexte » 10/10 | S | **Retenu, lot 2** |
| 9 | Nettoyeur de prompt (`nettoyeur-prompt`) | P3 | « nettoyer prompt » **0** : pari éditorial | M | **Retenu, lot 2** |
| 10 | Validateur YAML et conversion JSON (`validateur-yaml`) | P1 P2 | « yaml validator » 10/10, « validateur yaml » 10/10 | S | **Retenu, lot 3** |
| 11 | Validateur Kubernetes (`validateur-kubernetes`) | P2 | « kubernetes yaml » 10/10 | L | **Retenu, lot 3** |
| 12 | Analyse de Dockerfile (`analyse-dockerfile`) | P1 P2 | « dockerfile lint » 10/10 ; hadolint 12 598 étoiles | L | **Retenu, lot 3** |
| 13 | docker run vers Compose (`docker-run-vers-compose`) | P1 P2 | « docker run to compose » 10/10 | M | **Retenu, lot 3** |
| 14 | Générateur de workflow GitHub Actions (`generateur-github-actions`) | P1 P2 | « github actions » 10/10, requête large | M | **Retenu, lot 3** |
| 15 | Calculateur chmod (`calculateur-chmod`) | P1 | « chmod calcul » 10/10 | S | **Retenu, lot 4** |
| 16 | Testeur de regex (`testeur-regex`) | P1 P2 | « regex test » 10/10 | M | **Retenu, lot 4** |
| 17 | Comparateur de textes (`comparateur-textes`) | P1 P2 P3 | « comparer deux textes » 10/10 : la plus grand public | S | **Retenu, lot 4** |
| 18 | .env ↔ JSON (`env-json`) | P1 P2 | « env to json » 5 | S | **Retenu, lot 4** |
| 19 | Générateur de .gitignore (`generateur-gitignore`) | P1 | « gitignore generator » 10/10 ; `github/gitignore` 176 655 étoiles | S | **Retenu, lot 4** |
| – | Formateur JSON | tous | « json formatter » 9 | S | Écarté : saturé ; le 10 couvre le besoin |
| – | Base64, UUID, mots de passe | tous | 10/10 chacun | S | Écartés : saturés, rien à expliquer de plus |
| – | Convertisseur d'horodatage | P1 P2 | « timestamp convertisseur » 3 | S | Écarté en v1, premier candidat v1.1 |
| – | Générateur nginx | P2 | 10/10, dont « mozilla » | L | Écarté : Mozilla est déjà la référence |
| – | Image, PDF, audio, vidéo | grand public | Cœur des Jellykit | L | Écarté : hors niche |
| – | Outil qui appelle un LLM | P3 | – | L | Écarté : impose un backend et un budget |

**Total : 19 outils** (12 DevOps : 1 à 3, 10 à 13, 15 à 19 ; 5 IA : 5 à 9 ; 2 automatisation : 4 et 14).

## 4. Comportement attendu

### Commun à tous

- Un exemple prérempli : la page montre un résultat dès l'arrivée.
- Le résultat se met à jour pendant la frappe. Un bouton copie chaque sortie.
- Une erreur dit quoi corriger, avec la ligne quand elle existe. Jamais de page vide.
- Sous l'outil : explication courte, pièges fréquents, sources, 2 à 4 outils liés.
- Rien de ce qui est saisi n'est envoyé, stocké, ni placé dans l'URL.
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
| `generateur-github-actions` | Workflow Node, Python ou Docker avec permissions minimales et actions épinglées par SHA | SHA datés dans les données du site |
| `calculateur-chmod` | Octal ↔ symbolique, phrase par rôle. Alertes : 777, setuid, setgid | – |
| `testeur-regex` | Correspondances et groupes ; arrêt après le délai maximal | Moteur JavaScript uniquement, c'est écrit |
| `comparateur-textes` | Différences par ligne et par mot | Texte seul |
| `env-json` | Conversion dans les deux sens. Alertes : clé dupliquée, guillemets, valeur qui ressemble à un secret | – |
| `generateur-gitignore` | Fusion de modèles sans doublons | Modèles `github/gitignore` (CC0-1.0), copie datée |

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
interface Contexte { maintenant: Date; donnees: DonneesSite }   // injected, never read globally
type Resultat =
  | { ok: true; sorties: Sortie[]; alertes: Alerte[] }
  | { ok: false; erreur: { message: string; ligne?: number; colonne?: number } }
type Sortie =
  | { type: 'phrase'; titre: string; texte: string }
  | { type: 'code'; titre: string; langage: string; texte: string; fichier?: string }
  | { type: 'tableau'; titre: string; colonnes: string[]; lignes: string[][] }
  | { type: 'segments'; titre: string; segments: { texte: string; marque?: 'ajout' | 'retrait' | 'trouve' }[] }
interface Alerte { niveau: 'info' | 'attention' | 'danger'; message: string }
```

- **Un dossier par outil** : `src/outils/<slug>/` contient `outil.ts`, `fiche.fr.md`, `outil.test.ts`. Le registre `src/outils/index.ts` les découvre tout seul ; aucune liste à tenir à la main.
- **Un seul rendu** : `src/ui/` affiche les `Champ` et les `Sortie`. Un outil n'écrit pas de HTML.
- **Un seul lieu d'exécution** : un Web Worker, arrêté après 2 s. Une regex explosive ne fige donc pas la page.
- **Horloge et données injectées** par `Contexte`, ce qui rend les tests reproductibles.
- **Pas d'évaluation de code** : la politique de sécurité interdit `unsafe-eval`. Ajv, qui génère du code, est donc compilé au moment du build.

Détails : [ADR-0001](adr/0001-site-statique-sans-backend.md) et [ADR-0002](adr/0002-outil-module-profond.md).

## 6. Tests

Deux niveaux, pas plus :

1. **`executer()`** (Vitest) : entrée → résultat, avec les vecteurs de [tickets.md](tickets.md). Aucun test sur les fonctions internes.
2. **Le site construit** (Playwright, sur l'image servie) : parcours, en-têtes de sécurité, absence de requête externe, accessibilité, pages sans JavaScript.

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
| `generateur-github-actions` | Un workflow sûr par défaut : les trois lignes qu'on oublie |
| `calculateur-chmod` | Arrête le 777 : trois cas, trois bons droits |
| `testeur-regex` | La regex qui bloque un serveur |
| `comparateur-textes` | Ce que l'IA a vraiment changé dans ton texte |
| `env-json` | Le `.env` presque commité, et comment l'éviter |
| `generateur-gitignore` | Le premier fichier à créer dans un dépôt |

Le dashboard ajoute un rendez-vous : « ce qui a changé de prix », tiré de l'historique Git.

## 9. Hors périmètre v1

Compte, backend, appel à un LLM, publicité, mode hors ligne, anglais, partage par lien, API publique, extension de navigateur.

## 10. Mesure du succès

Pas d'objectif de trafic chiffré : aucune base ne permet d'en fixer un. Relevé 90 jours après la mise en ligne :

- impressions et clics par page dans la Search Console ;
- pages vues par outil dans les journaux nginx sans IP ([ADR-0005](adr/0005-mesure-sans-traceur.md)) ;
- âge maximal des données du dashboard.

Règle de décision : la v1.1 développe la famille d'outils la plus consultée. Un outil sans aucune impression à 90 jours est réécrit ou retiré.
