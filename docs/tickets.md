# Tickets v1.1

Ordre de réalisation. Chaque ticket livre quelque chose de visible et part d'un test qui échoue.
Références : [spec](spec-v1.md), [catalogue](catalogue-blocs.md), [sécurité](securite.md), [dashboard](dashboard.md), [ADR](adr/).

| Lot | Tickets | Résultat |
|---|---|---|
| **1. En ligne, avec la pièce maîtresse** | 1 à 8 | 4 outils, dont le constructeur (GitHub Actions, GitLab CI) |
| **2. Constructeurs complets et Kubernetes** | 9 à 15 | Azure, Jenkins, 5 outils de plus, guides k3d |
| **3. IA et données** | 16 à 22 | Dashboard LLM rafraîchi, 5 outils IA |
| **4. Comparatifs et outils courants** | 23 à 29 | VPS, observabilité, 7 outils : total 21 |

**Terminé veut dire**, pour tous : tests verts en CI, `npm run check` sans erreur, fiche en français relue, aucun lien mort, seuils de l'[ADR-0012](adr/0012-referencement-et-reponses-ia.md) tenus dès le ticket 3, et la PR cite pour chaque critère son test (`fichier::nom`).

Horloge des tests, sauf mention contraire : `2026-12-22T18:00:00+01:00`, fuseau `Europe/Paris`.

---

## Lot 1

### 1. Fondation, avec `cron-explique` de bout en bout
**Bloqué par :** la carte design (monteur, puis critique d'architect), validée et intégrée à la base du ticket.
**À intégrer d'abord :** les tokens et les maquettes validés de `design/` (branche `design/ui`). **Aucune décision visuelle n'est laissée à coder** : couleur, typographie, espacement, composant ou état absent de `design/` → arrêt et commentaire sur la carte.
**Livre :** un site construit, servi par son image, avec un premier outil réel. Contrat `Outil`, registre, rendu, Worker, CI.

Design :
- [ ] Les styles du site utilisent les tokens de `design/`, sans les recopier. Le lint refuse une couleur, une police ou une taille de texte écrite en dur ailleurs ; un essai fautif prouve qu'il échoue.
- [ ] Captures de la page `cron-explique` à 360 px et sur ordinateur jointes à la PR, à côté des maquettes correspondantes. Tout écart est listé.

Tests d'abord, `src/outils/cron-explique/outil.test.ts` :
- [ ] `*/15 9-17 * * 1-5` : phrase en français ; prochaines exécutions le 23/12/2026 à 09:00, 09:15, 09:30, 09:45, 10:00.
- [ ] `0 3 1 * 1` : alerte « l'un ou l'autre » ; exécutions les 28/12, 01/01 et 04/01 à 03:00.
- [ ] `30 2 * * *`, horloge au 27/03/2027 à 12:00 : alerte sur l'heure sautée du 28/03/2027.
- [ ] `0 0 12 * * ?` : refus « format Quartz », pas une erreur brute.
- [ ] `61 * * * *` et entrée vide : `ok: false`, message qui nomme le champ.

Tests du site, `tests/site.spec.ts`, sur l'image construite :
- [ ] La page affiche l'exemple et son résultat **sans JavaScript**.
- [ ] La CSP servie est celle de l'ADR-0001 et la console ne signale aucune violation.
- [ ] Saisir une valeur repère ne déclenche aucune requête qui la contient, ni aucune requête hors du domaine.
- [ ] Un outil de test qui boucle sans fin est arrêté en 2 s ; la page reste utilisable et l'outil suivant fonctionne.
- [ ] Zéro violation axe « serious » ou « critical » ; pas de défilement horizontal à 360 px.
- [ ] Le conteneur tourne en non-root sur le port 8080 ; une URL inconnue renvoie un vrai 404.

Tests du registre, `src/outils/registre.test.ts` :
- [ ] Slugs uniques et égaux au nom du dossier ; `lies` pointe vers des outils existants.
- [ ] Chaque exemple donne `ok: true` ; chaque outil a sa fiche.
- [ ] Le sitemap contient exactement les outils du registre.

CI, `.github/workflows/ci.yml` :
- [ ] `permissions: {}` au niveau du workflow, `contents: read` par job, `persist-credentials: false`.
- [ ] Actions épinglées par SHA complet ; `actionlint` et `zizmor` passent.
- [ ] Image construite avec `load: true`, testée dans le même job, analysée par Trivy (seuil au ticket 2).
- [ ] `dependabot.yml` couvre npm, docker et github-actions.

Ajouts v1.1 :
- [ ] `SITE_NAME` vaut « ODT Ops » ; sur chaque page, le pied de page affiche « © 2026 Djihadi Ahamdy · Code : Apache-2.0 · Contenu : CC-BY-4.0 », avec un lien vers chaque licence.
- [ ] Le Worker refuse une entrée de plus de 1 Mo avant de la lire.
- [ ] Tous les en-têtes de [securite.md](securite.md), section 2, sont servis, y compris sur une 404.
- [ ] `tests/site.spec.ts` visite **chaque URL du sitemap** et échoue si une ressource vient d'un autre domaine. Une page de test qui charge une image externe prouve que le test sait échouer.
- [ ] `localStorage`, `sessionStorage` et cookies sont vides après l'usage d'un outil.

### 2. Dépôt public sûr
**Bloqué par :** 1. Les réglages GitHub attendent la création du dépôt (action A3).
**Livre :** une CI qui refuse un dépôt dangereux. Prouver chaque blocage par un essai volontairement fautif, puis le retirer.
- [ ] gitleaks sur tout l'historique : un faux secret assemblé sur une branche d'essai locale fait échouer le contrôle.
- [ ] CodeQL sur JavaScript et TypeScript ; droits `security-events: write` sur ce seul job.
- [ ] Trivy échoue sur HIGH ou CRITICAL corrigeable, pour le lockfile et pour l'image.
- [ ] Lockfile absent ou désynchronisé : `npm ci` échoue. Les scripts d'installation autorisés sont listés.
- [ ] Le lint refuse `eval`, `new Function`, `innerHTML`, et `fetch` hors du chargeur du site.
- [ ] `LICENSE`, `NOTICE`, `LICENSE-CONTENT` et le champ `license` de `package.json` conformes à l'[ADR-0010](adr/0010-licences.md), section « Fichiers » ; un test compare `NOTICE` au texte exact. Pas d'en-tête de licence par fichier.
- [ ] Le `README.md` dit quelle partie suit quelle licence et quel crédit donner : « Djihadi Ahamdy ».
- [ ] `SECURITY.md` présent ; `THIRD_PARTY_NOTICES` généré au build et servi par le site. Le nom légal n'apparaît que dans les mentions légales.
- [ ] Après création du dépôt : règle sur `main`, *secret scanning*, *push protection* et signalement privé actifs. La sortie de `gh api` est jointe à la PR.

### 3. Référencement et réponses IA
**Bloqué par :** 1.
**Livre :** le gabarit de page de l'[ADR-0012](adr/0012-referencement-et-reponses-ia.md), appliqué à `cron-explique`.

`tests/referencement.spec.ts`, sur chaque URL du sitemap :
- [ ] `<title>` unique de 60 caractères au plus ; description unique de 70 à 155 caractères ; un seul `h1` ; `canonical` égal à l'URL.
- [ ] Sans JavaScript : définition de 40 à 60 mots, exemple avec résultat, 3 à 5 questions, sources.
- [ ] JSON-LD valide, avec les types prévus. Chaque question du JSON-LD est affichée mot pour mot. `aggregateRating` et `review` absents.
- [ ] `sitemap.xml`, `robots.txt` et `/llms.txt` contiennent exactement les pages du registre.
- [ ] Aucun `hreflang` tant qu'il n'y a qu'une langue.
- [ ] Lighthouse mobile, médiane de 3 passages : SEO ≥ 95, accessibilité ≥ 95, performance ≥ 90, LCP ≤ 2,5 s, CLS ≤ 0,1.

### 4. `calculateur-cidr` et `decodeur-jwt`
**Bloqué par :** 3.

`calculateur-cidr` :
- [ ] `192.168.1.10/26` : réseau `192.168.1.0`, diffusion `192.168.1.63`, plage `.1` à `.62`, 62 hôtes.
- [ ] `10.0.0.0/31` : 2 adresses utilisables, mention RFC 3021. `10.0.0.1/32` : 1 adresse.
- [ ] `10.0.0.0/24` découpé en /26 : 4 réseaux, dans l'ordre.
- [ ] `0.0.0.0/0` ne déborde pas. `300.1.1.1/24`, `10.0.0.0/33` et une IPv6 : messages distincts.

`decodeur-jwt`, jetons fabriqués dans le test, jamais copiés d'un service :
- [ ] En-tête et contenu décodés, accents compris (UTF-8 et base64url).
- [ ] `exp` passé : alerte avec la date. `exp` absent : alerte. `alg: none` : alerte `danger`.
- [ ] La mention « signature non vérifiée » est présente dans **tous** les résultats ; le mot « valide » n'apparaît jamais.
- [ ] Deux parties, base64 cassé, JSON cassé : trois messages différents. Un JWE à 5 parties est reconnu et refusé.
- [ ] L'avertissement sur les secrets est visible à côté du champ.

### 5. Brique graphe
**Bloqué par :** 1.
**Livre :** `src/lib/graphe/` et la sortie `{ type: 'graphe' }`, montrés par une page de test non publiée. Contrat : [ADR-0007](adr/0007-rendu-des-schemas.md).
- [ ] Trois nœuds en ligne : positions croissantes, aucun chevauchement. Même entrée, même SVG.
- [ ] Les 12 services de `microservices-demo`, écrits à la main sous forme de `Graphe` : aucun nœud ne se chevauche.
- [ ] Un titre `<script>alert(1)</script>` s'affiche en texte, dans le SVG et dans Mermaid.
- [ ] SVG sans `style=` ni `<style>` ; aucune violation de CSP dans la console.
- [ ] PNG et SVG téléchargés non vides ; le PNG s'ouvre aux bonnes dimensions.
- [ ] Le texte Mermaid est accepté par `mermaid`, installé pour les tests seulement et absent du site.
- [ ] Équivalent texte présent ; nœuds atteignables au clavier. 301 nœuds : message.

### 6. `constructeur-pipeline`, GitHub Actions de bout en bout
**Bloqué par :** 3, 5.
**Livre :** choisir un modèle, ajouter un security gate, lire le code et le schéma. Boutons seulement, sans glisser.

`src/outils/constructeur-pipeline/constructeur.test.ts` :
- [ ] Le modèle Node complet donne `docs/references/pipeline.github.yml`, comparé après lecture YAML.
- [ ] Ajouter le bloc gitleaks : un job de plus à l'étape de vérification, `fetch-depth: 0`, et `needs` du build mis à jour.
- [ ] Déplacer un job à l'étape suivante change ses dépendances dans le code **et** dans le graphe.
- [ ] Retirer « Build » alors qu'un bloc utilise son artefact : refus avec la raison.
- [ ] Approbation : `environment` sur le job suivant, plus la consigne de réglage GitHub.
- [ ] Nom contenant `"; rm -rf /`, retour à la ligne ou `${{ secrets.X }}` : refusé ou neutralisé, jamais exécutable.
- [ ] Toutes les versions viennent de `data/catalogue/versions.json`, avec source et date. Aucun SHA dans le code.

CI et site :
- [ ] `actionlint` et `zizmor` acceptent chaque modèle de départ, et chaque bloc ajouté seul.
- [ ] Parcours Playwright au clavier : ajouter Trivy, régler la gravité, copier le code.
- [ ] Cliquer un nœud ouvre les options du bloc ; annuler rétablit le code précédent à l'identique.
- [ ] Un ajout s'affiche en moins de 200 ms. JavaScript de la page : 100 Ko gzip au plus.
- [ ] Sous le code : date des versions et liste « À régler chez toi » (secrets, registre, environnement).

### 7. GitLab CI, changement de techno et glisser-déposer
**Bloqué par :** 6.
- [ ] Le modèle Node donne `docs/references/pipeline.gitlab-ci.yml`, comparé après lecture YAML.
- [ ] GitHub → GitLab → GitHub : modèle inchangé, code final identique.
- [ ] CodeQL sous GitLab : alerte, Semgrep proposé, bloc conservé pour le retour à GitHub.
- [ ] Un job nommé `image`, `stages` ou `cache` reçoit un suffixe. Test sur tous les mots réservés du schéma GitLab.
- [ ] Le schéma JSON de l'éditeur GitLab, copié à une date connue, accepte chaque modèle.
- [ ] Glisser un bloc produit la même `Action` et le même code que les boutons.
- [ ] À 360 px : quatre onglets, tout le parcours aux boutons. Déplacements annoncés par `aria-live`.
- [ ] Pages `/github-actions/` et `/gitlab-ci/` avec fiche, exemple et FAQ propres.

### 8. Mise en ligne
**Bloqué par :** 2, 4, 7 et les actions A3 et A4 de [owner-actions.md](owner-actions.md).
- [ ] Accueil : recherche, trois familles, compteur dérivé du registre.
- [ ] Pages « Confidentialité », « Méthode », « Mentions légales ». La première décrit les journaux réels, Traefik compris, après vérification sur le serveur.
- [ ] Journaux nginx sans IP ni navigateur : test sur une ligne produite par le conteneur.
- [ ] `https://tools.ohdji.dev` répond 200 avec un certificat valide ; http redirige vers https ; en-têtes relus en production.
- [ ] `tests/site.spec.ts` passe contre l'URL publique.
- [ ] Retour arrière essayé une fois et noté dans `docs/runbook.md`.
- [ ] Mentions légales conformes à [mentions-legales.md](mentions-legales.md), avec les points « À régler avant publication » réglés. L'e-mail de l'éditeur est affiché ; aucun téléphone de l'éditeur.
- [ ] Une page par type passe [validator.schema.org](https://validator.schema.org/) sans erreur ; captures jointes à la PR.
- [ ] Lighthouse SEO ≥ 95 sur l'URL publique.
- [ ] Les 10 questions types aux moteurs IA sont écrites et posées une première fois.

---

## Lot 2

### 9. `comparateur-textes`, étendu aux fichiers
**Bloqué par :** 3.
- [ ] Différences par ligne et par mot ; CRLF signalé ; textes identiques annoncés comme tels. Lisible sans la couleur.
- [ ] Deux fichiers déposés ou choisis par bouton ; aucune requête réseau pendant le dépôt.
- [ ] Fichier de 1,1 Mo : refus avant lecture. Excel, Word, PDF ou binaire : message clair.
- [ ] YAML et JSON : mêmes clés dans un autre ordre = « aucune différence de sens ».
- [ ] `spec.replicas` de 2 à 3 : une ligne, avec le chemin et les deux valeurs.
- [ ] Plusieurs documents Kubernetes : rapprochés par `apiVersion`, `kind`, `namespace` et `name`, pas par position. Doublon : signalé.
- [ ] Une liste réordonnée est une différence, et la page l'explique. `1` et `"1"` sont différents.
- [ ] Fichier YAML contre JSON équivalent : aucune différence de sens.

### 10. Constructeur : Azure Pipelines
**Bloqué par :** 7.
- [ ] Le modèle Node donne `docs/references/pipeline.azure.yml`, comparé après lecture YAML.
- [ ] Le schéma de l'extension Microsoft accepte chaque modèle.
- [ ] Approbation : job `pool: server`. Dépendances entre étapes exactes, y compris quand une condition saute une étape.
- [ ] Références Python et Java écrites, validées et sourcées ; page `/azure-pipelines/`.

### 11. Constructeur : Jenkinsfile et shared library
**Bloqué par :** 7.
- [ ] Le modèle Node donne `docs/references/pipeline.Jenkinsfile`, comparé ligne à ligne sans les commentaires.
- [ ] En CI, un Jenkins jetable avec les plugins du catalogue valide chaque modèle par `/pipeline-model-converter/validate`.
- [ ] Matrice : une branche `parallel` par version, jamais `matrix` dans `parallel`.
- [ ] Shared library : `vars/<nom>.groovy` avec `def call` et un `pipeline` entier, plus un `Jenkinsfile` d'appel `@Library('<bibliothèque>@<version>') _`. Les deux se téléchargent.
- [ ] La shared library est chargée une fois dans le Jenkins jetable, avec un pipeline `echo` ; résultat joint à la PR.
- [ ] Apostrophe, `$` et retour à la ligne dans une commande : échappés en Groovy.
- [ ] Plugins nécessaires listés sous le code ; pages `/jenkins/` et `/jenkins-shared-library/`.

### 12. `generateur-manifest`
**Bloqué par :** 6.
- [ ] L'exemple donne `docs/references/application.k8s.yaml`, comparé après lecture YAML.
- [ ] Sans HPA : `replicas` présent. Avec HPA : absent, avec l'explication.
- [ ] HPA sans demande de CPU : refus, car le calcul en pourcentage en dépend.
- [ ] Changer le port met à jour conteneur, Service et probes. Changer le nom garde les sélecteurs cohérents.
- [ ] Un Secret est cité par son nom ; aucun champ ne demande sa valeur.
- [ ] `kubeconform -strict` accepte toutes les combinaisons d'options ; Trivy ne signale rien en HIGH sur l'exemple.
- [ ] Copier en un clic. « Ouvrir dans… » transmet le texte, puis `sessionStorage` est vide.

### 13. `visualiseur-infra`
**Bloqué par :** 5.
- [ ] `release/kubernetes-manifests.yaml` de `microservices-demo` : chaque Service relié à son Deployment, sans lien inventé. Liste attendue écrite à la main dans le test.
- [ ] Ingress → Service → pods, avec les ports. Port nommé résolu.
- [ ] Sélecteur : **tous** les labels doivent correspondre, dans le même namespace. `matchExpressions` pris en compte.
- [ ] Service sans pod, Ingress vers un Service absent, ConfigMap ou PVC introuvable : lien `casse` et message.
- [ ] ConfigMap, Secret et PVC reliés par `env`, `envFrom` et `volumes`. Valeur d'un Secret absente de la page, du SVG et de Mermaid.
- [ ] Compose : `depends_on`, réseaux, volumes et ports des deux fixtures.
- [ ] Bombe d'alias, 1,1 Mo, 301 ressources : refus clair en moins de 2 s.
- [ ] Texte contenant `{{ .Values` : « modèle Helm, à rendre d'abord avec `helm template` ».

### 14. `validateur-yaml` et `validateur-kubernetes`
**Bloqué par :** 3.
- [ ] Erreur d'indentation : ligne et colonne exactes. Clé dupliquée : alerte. `pays: no` : alerte YAML 1.1.
- [ ] Bombe d'alias YAML : refus rapide.
- [ ] Deployment avec `replica:` au lieu de `replicas:` : champ inconnu, chemin donné.
- [ ] Deux documents, un seul fautif : le bon est nommé. CRD : « non vérifiée », pas « correcte ».
- [ ] Trois dernières versions mineures de Kubernetes ; schémas servis par notre domaine, chargés à la demande.
- [ ] Validateurs Ajv compilés au build ; aucune violation de CSP.
- [ ] Licence de `yannh/kubernetes-json-schema` lue avant copie (l'API dit `NOASSERTION`). En cas de doute, générer depuis l'OpenAPI de Kubernetes.
- [ ] Le manifest reçu par « Ouvrir dans… » est validé dès l'arrivée.

### 15. Guides k3d
**Bloqué par :** 3, et la relecture de Djihadi (action A6). Plan : [guides-k3d.md](guides-k3d.md).
- [ ] Guides `installer`, `premier-cluster`, `registry-locale`, `ingress`, et page d'accueil.
- [ ] En CI, les commandes de chaque guide créent un cluster k3d 5.9.0 et obtiennent le résultat annoncé.
- [ ] Le manifest du guide `ingress` est celui de `generateur-manifest`.
- [ ] `HowTo` dans le JSON-LD, étapes identiques à la page. Liens externes en 200.
- [ ] Chaque guide mène à un outil, et l'outil au guide.

---

## Lot 3

### 16. Données LLM : premier relevé
**Bloqué par :** 1.
**Livre :** `data/llm/selection.json`, `prix.json`, `change.json`, et `scripts/refresh-data.mjs` lancé à la main.

Tests, `scripts/refresh-data.test.ts`, sur des réponses enregistrées et réduites aux modèles utiles :
- [ ] A et B égales : `concordant`. Différentes : `divergent`, `valeur: null`, deux relevés conservés.
- [ ] Zéro ou vide des deux côtés : `absent`. Un seul côté présent : `source-unique`.
- [ ] `gemini-3.8-flash` enregistré à 0,75 et 1,50 : `divergent`.
- [ ] Un identifiant introuvable est nommé dans l'erreur. Aucun rapprochement approché.
- [ ] Source en 500 ou en JSON cassé : anciennes valeurs **et anciennes dates** gardées, code de sortie non nul.
- [ ] Les paliers longs sont lus (`…_above_272k_tokens` et `…_above_200k_tokens`).
- [ ] Le schéma refuse un chiffre sans `url` ou sans `releve_le`.
- [ ] La sélection compte 15 à 25 modèles de 6 éditeurs, chacun avec l'URL de prix de l'éditeur.

### 17. `cout-appel-llm`
**Bloqué par :** 3, 16.
Prix fictifs dans les tests, en $ par million : entrée 2, sortie 10, lecture du cache 0,1, écriture 2,5.
- [ ] 10 000 tokens d'entrée dont 8 000 lus en cache, 1 000 en sortie : **0,0148 $**. Pour 1 000 appels : 14,80 $.
- [ ] Palier à 272 000 tokens (entrée 4, sortie 15), 300 000 en entrée et 1 000 en sortie : **1,215 $**. Hypothèse « toute la requête passe au palier » à confirmer sur la page de l'éditeur avant de coder.
- [ ] Prix de cache inconnu : prix d'entrée utilisé, avec alerte.
- [ ] Modèle `divergent` : aucun coût inventé ; les deux valeurs sont montrées et un prix manuel est demandé.
- [ ] Le résultat porte la date, le statut, « hors taxes » et le taux de change daté.
- [ ] Cache supérieur à l'entrée, valeurs négatives : refus.

### 18. Dashboard, onglet LLM
**Bloqué par :** 17.
- [ ] Tableau complet sans JavaScript ; tri et filtre avec.
- [ ] Chaque chiffre donne source, URL et date, au clavier aussi.
- [ ] `divergent` et `absent` affichent « à vérifier » ; aucun `0 $` n'apparaît.
- [ ] Avec l'horloge avancée de 15 puis 46 jours : « relevé ancien », puis « à vérifier ».
- [ ] Un clic sur un modèle ouvre `cout-appel-llm` avec ce modèle.

### 19. `compteur-tokens` et `fenetre-contexte`
**Bloqué par :** 3, 16.
- [ ] Sur 5 textes (français, anglais, code, émojis, vide), le compte égale celui de `tiktoken`, enregistré comme référence.
- [ ] Un modèle hors de la liste d'encodages prouvés affiche « estimation ». Aucun coefficient inventé : on donne le compte `o200k_base` et on le dit.
- [ ] L'encodage n'est chargé que sur ces pages ; sa taille compressée est mesurée et notée dans la PR.
- [ ] Un texte de 1 Mo respecte la limite de 2 s ou donne un message clair.
- [ ] `fenetre-contexte` réserve la place de la réponse et signale un dépassement.

### 20. `cout-agent`
**Bloqué par :** 17. Même module de prix que le ticket 17.
Modèle de calcul : `C1 = S + u`, `Ci = Ci-1 + o + u`. Avec cache, le tour i lit `Ci-1` et écrit `Ci − Ci-1`.
- [ ] S = 1 000, u = 100, o = 200, 3 tours, prix fictifs du ticket 17 : **0,0144 $** sans cache, **0,0105 $** avec.
- [ ] Un tour : le cache coûte plus cher que sans, et l'outil le dit.
- [ ] Le palier long s'applique au tour où le contexte le dépasse.
- [ ] Contexte maximal dépassé : le tour fautif est nommé.
- [ ] L'hypothèse « cache toujours trouvé » est affichée.

### 21. `nettoyeur-prompt`
**Bloqué par :** 3.
- [ ] Clés au format OpenAI, Anthropic, GitHub et AWS, JWT, clé privée PEM, e-mail et IPv4 sont masqués. Valeurs de test factices, assemblées dans le test pour ne pas déclencher l'analyse de secrets.
- [ ] Une même valeur reçoit toujours le même repère (`[EMAIL_1]`).
- [ ] Un SHA Git, un UUID et une version `1.2.3.4` précédée de `v` ne sont pas masqués.
- [ ] Caractères invisibles retirés et comptés ; blocs de code non reformatés.
- [ ] La mention « aide, pas une garantie » est toujours visible.

### 22. Rafraîchissement automatique
**Bloqué par :** 16.
**Décidé le 22/12/2026 :** chief accepte la fusion automatique des PR de prix si tous les contrôles d'anomalie passent ([dashboard](dashboard.md), section 4). Les changements du catalogue de blocs restent relus.
- [ ] PR de prix avec CI verte et contrôles d'anomalie passés : fusionnée sans relecture. CI rouge ou en attente : pas de fusion.
- [ ] Rien de neuf : aucune PR. Relevé de 7 jours ou prix changé : une PR.
- [ ] Taux de change ou étoiles seuls : aucune PR.
- [ ] Variation de plus de 30 %, modèle disparu, ou fichier hors `data/` : label `donnees-a-relire`, pas de fusion.
- [ ] Deux passages le même jour ne créent pas deux PR.
- [ ] Le mode `DRY_RUN=1` est celui par défaut.
- [ ] Un échec est visible par chief, avec le nom de la source.
- [ ] Le même passage signale les versions du catalogue de blocs dépassées. Il ouvre une PR à relire, **jamais fusionnée seule** : une action compromise y entrerait.

---

## Lot 4

### 23. Dashboard, onglet VPS
**Bloqué par :** 18, 22.
- [ ] OVH : codes exacts, prix sans engagement, hors taxes ; un code absent déclenche une alerte.
- [ ] Scaleway : prix horaire × 730, marqué « calculé » ; un prix à 0 est `absent`.
- [ ] Devise d'origine en premier, conversion en second.
- [ ] Hetzner : saisie manuelle datée ou « à vérifier ».
- [ ] Conditions d'utilisation des trois API relues ; lien et conclusion dans la PR.

### 24. Dashboard, onglet Observabilité
**Bloqué par :** 18, 22.
- [ ] Faits GitHub et faits manuels distingués à l'écran.
- [ ] `NOASSERTION` n'est jamais affiché ; la licence vient du fichier lu, avec son URL.
- [ ] Chaque quota garde l'unité de l'éditeur. Dépôt archivé ou sans version depuis 12 mois : signalé.
- [ ] Un fait de plus de 45 jours est signalé.

### 25. `analyse-dockerfile`
**Bloqué par :** 3.
- [ ] 12 règles, chacune avec un Dockerfile fautif, un correct, et l'URL de la documentation Docker qui la justifie.
- [ ] Multi-étapes, suites de ligne et heredoc lus correctement.
- [ ] Aucun code ni texte repris de hadolint (GPL-3.0).

### 26. `docker-run-vers-compose`
**Bloqué par :** 3.
- [ ] Ports, volumes, variables, réseau, redémarrage, nom, utilisateur et limites convertis.
- [ ] Guillemets et suites de ligne `\` gérés.
- [ ] Toute option non convertie est listée. `--privileged` et le montage de `docker.sock` déclenchent une alerte.
- [ ] En CI, `docker compose config` accepte chaque sortie.

### 27. `cron-vers-systemd`
**Bloqué par :** 3. Réutilise `src/lib/cron.ts`.
- [ ] `*/15 9-17 * * 1-5` donne `OnCalendar=Mon..Fri *-*-* 09..17:00/15:00`.
- [ ] `0 3 1 * 1` donne **deux** lignes : `*-*-01 03:00:00` et `Mon *-*-* 03:00:00`.
- [ ] `@reboot` donne `OnBootSec=`, sans `OnCalendar`.
- [ ] `%` dans la commande est échappé ; une commande avec redirection ou tube passe par `/bin/sh -c`, avec une alerte.
- [ ] En CI, `systemd-analyze calendar` accepte chaque expression produite et donne les mêmes 5 dates que `cron-explique`.

*Les deux premières expressions ont été acceptées par `systemd-analyze` le 22/12/2026, avec les dates attendues.*

### 28. `calculateur-chmod`, `env-json`, `generateur-gitignore`
**Bloqué par :** 3.
- [ ] `755` ↔ `rwxr-xr-x`, `4755` ↔ `rwsr-xr-x`, `1777` ↔ `rwxrwxrwt` ; alertes sur 777 et setuid.
- [ ] `.env` : guillemets, `export`, `=` dans la valeur, commentaire. Aller-retour sans perte. Clé dupliquée : alerte.
- [ ] `.gitignore` : fusion sans doublon et sans casser l'ordre des négations `!` ; commit source et date affichés.

### 29. `testeur-regex`
**Bloqué par :** 3.
- [ ] Groupes nommés et numérotés ; correspondance vide sans boucle infinie.
- [ ] `(a+)+$` sur 40 `a` suivis de `!` : arrêt en 2 s avec explication.

---

## Brief coder du lot 1, prêt à coller

```text
Repo: /home/hermes/code/ohdji-tools. Start from main once the spec (design/v1)
and the validated UI design (design/ui) are both merged.
Mission: ticket <N> of docs/tickets.md, lot 1 (1 to 8). One ticket = one branch = one PR.
Product name: ODT Ops. Public signature: Djihadi Ahamdy.

Read first: docs/spec-v1.md (sections 4 to 6), the ticket, design/ (tokens and
mockups), ADR-0001, 0002, 0011.
Then, by ticket:
- 2: docs/securite.md, ADR-0010
- 3: ADR-0004, ADR-0012
- 5: ADR-0007
- 6, 7: docs/catalogue-blocs.md, docs/references/, ADR-0007, 0008, 0009
- 8: docs/mentions-legales.md, docs/owner-actions.md

Method:
1. Write the ticket's tests, run them, and see them fail for the right reason.
2. Implement the minimum that makes them pass.
3. Run lint, type check, unit tests, build, then Playwright against the image.
4. In the PR, map every acceptance criterion to its test (file::name) with real output.

Rules:
- Outil (spec, section 5), Constructeur (ADR-0008), Pipeline (ADR-0009) and Graphe
  (ADR-0007) are the contracts. If one does not fit, stop and comment on the card.
- Make no visual decision. Use the tokens and mockups in design/. If a colour, size,
  component or state is missing there, stop and comment on the card.
- A tool never writes HTML, never reads the clock, never touches the network.
- The pipeline builder writes code. It never parses or runs a pipeline.
- docs/references/ are the expected outputs. If a validator disagrees with one,
  report it; do not silently edit the reference.
- No external request at runtime. No unsafe-inline or unsafe-eval in the CSP.
  A library that breaks the CSP is rejected.
- Never invent an action, task, plugin or version. Read it from its official source
  and record URL and date in data/catalogue/versions.json.
- Escape every user value for its target: YAML through the yaml library, Groovy and
  shell through their own tested function.
- UI text in French; code, commits and PR in English.
- Do not copy code, text or branding from Jellykit, IT-Tools, hadolint or GitLab docs.
- Pin exact dependency versions, images by digest, GitHub Actions by full SHA.
- No secret, real token or personal data, including in fixtures. Record the source,
  licence and commit of every fixture in tests/fixtures/SOURCES.md.
- Do not deploy, create the GitHub repo, create accounts or buy anything. Do not merge.

Pattern to reuse (read, do not copy blindly): /home/hermes/code/soitsu-blog
(Astro, nginx, Dokploy). Differences: non-root nginx on port 8080, Node LTS,
strict CSP without unsafe-inline.
```

Une fois le design validé, lancer le ticket 1 seul. Une fois fusionné, les 2, 3 et 5 avancent en parallèle. Ensuite 4 et 6, puis 7, puis 8.
