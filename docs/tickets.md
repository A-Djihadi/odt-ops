# Tickets v1

Ordre de réalisation. Chaque ticket livre quelque chose de visible et part d'un test qui échoue.
Références : [spec](spec-v1.md), [dashboard](dashboard.md), [ADR](adr/).

| Lot | Tickets | Résultat |
|---|---|---|
| **1. Fondation et 5 outils** | 1 à 7 | Site en ligne |
| **2. IA et données vivantes** | 8 à 12 | Dashboard LLM rafraîchi, 4 outils IA |
| **3. Outils DevOps et comparatifs** | 13 à 18 | VPS, observabilité, 5 outils |
| **4. Outils courants** | 19 et 20 | 5 outils, total 19 |

**Terminé veut dire**, pour tous : tests verts en CI, `npm run check` sans erreur, fiche en français relue, aucun lien mort, et la PR cite pour chaque critère son test (`fichier::nom`).

Horloge des tests, sauf mention contraire : `2026-12-22T18:00:00+01:00`, fuseau `Europe/Paris`.

---

## Lot 1

### 1. Fondation, avec `cron-explique` de bout en bout
**Bloqué par :** rien.
**Livre :** un site construit, servi par son image, avec un premier outil réel. Contrat `Outil`, registre, rendu, Worker, CI.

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
- [ ] Image construite avec `load: true`, testée dans le même job, analysée par Trivy (échec sur CRITICAL).
- [ ] `dependabot.yml` couvre npm, docker et github-actions.

### 2. `calculateur-cidr`
**Bloqué par :** 1.
- [ ] `192.168.1.10/26` : réseau `192.168.1.0`, diffusion `192.168.1.63`, plage `.1` à `.62`, 62 hôtes.
- [ ] `10.0.0.0/31` : 2 adresses utilisables, mention RFC 3021. `10.0.0.1/32` : 1 adresse.
- [ ] `10.0.0.0/24` découpé en /26 : 4 réseaux, dans l'ordre.
- [ ] `0.0.0.0/0` ne déborde pas. `300.1.1.1/24`, `10.0.0.0/33` et une IPv6 : messages distincts.

### 3. `decodeur-jwt`
**Bloqué par :** 1. Les jetons de test sont fabriqués dans le test, jamais copiés d'un service.
- [ ] En-tête et contenu décodés, accents compris (UTF-8 et base64url).
- [ ] `exp` passé : alerte avec la date. `exp` absent : alerte. `alg: none` : alerte `danger`.
- [ ] La mention « signature non vérifiée » est présente dans **tous** les résultats ; le mot « valide » n'apparaît jamais.
- [ ] Deux parties, base64 cassé, JSON cassé : trois messages différents. Un JWE à 5 parties est reconnu et refusé.

### 4. `cron-vers-systemd`
**Bloqué par :** 1. Réutilise `src/lib/cron.ts`.
- [ ] `*/15 9-17 * * 1-5` donne `OnCalendar=Mon..Fri *-*-* 09..17:00/15:00`.
- [ ] `0 3 1 * 1` donne **deux** lignes : `*-*-01 03:00:00` et `Mon *-*-* 03:00:00`.
- [ ] `@reboot` donne `OnBootSec=`, sans `OnCalendar`.
- [ ] `%` dans la commande est échappé ; une commande avec redirection ou tube passe par `/bin/sh -c`, avec une alerte.
- [ ] En CI, `systemd-analyze calendar` accepte chaque expression produite et donne les mêmes 5 dates que `cron-explique`.

*Les deux premières expressions ont été acceptées par `systemd-analyze` le 22/12/2026, avec les dates attendues.*

### 5. Données LLM : premier relevé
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

### 6. `cout-appel-llm`
**Bloqué par :** 5.
Prix fictifs dans les tests, en $ par million : entrée 2, sortie 10, lecture du cache 0,1, écriture 2,5.
- [ ] 10 000 tokens d'entrée dont 8 000 lus en cache, 1 000 en sortie : **0,0148 $**. Pour 1 000 appels : 14,80 $.
- [ ] Palier à 272 000 tokens (entrée 4, sortie 15), 300 000 en entrée et 1 000 en sortie : **1,215 $**. Hypothèse « toute la requête passe au palier » à confirmer sur la page de l'éditeur avant de coder.
- [ ] Prix de cache inconnu : prix d'entrée utilisé, avec alerte.
- [ ] Modèle `divergent` : aucun coût inventé ; les deux valeurs sont montrées et un prix manuel est demandé.
- [ ] Le résultat porte la date, le statut, « hors taxes » et le taux de change daté.
- [ ] Cache supérieur à l'entrée, valeurs négatives : refus.

### 7. Mise en ligne
**Bloqué par :** 2, 3, 4, 6 et les actions A1 à A4 de [owner-actions.md](owner-actions.md).
- [ ] Accueil : recherche, trois familles, compteur dérivé du registre.
- [ ] Pages « Confidentialité », « Méthode », « Mentions légales ». La première décrit les journaux réels, Traefik compris, après vérification sur le serveur.
- [ ] Journaux nginx sans IP ni navigateur : test sur une ligne produite par le conteneur.
- [ ] `https://tools.ohdji.dev` répond 200 avec un certificat valide ; http redirige vers https ; en-têtes relus en production.
- [ ] `tests/site.spec.ts` passe contre l'URL publique.
- [ ] Retour arrière essayé une fois et noté dans `docs/runbook.md`.

---

## Lot 2

### 8. Dashboard, onglet LLM
**Bloqué par :** 6.
- [ ] Tableau complet sans JavaScript ; tri et filtre avec.
- [ ] Chaque chiffre donne source, URL et date, au clavier aussi.
- [ ] `divergent` et `absent` affichent « à vérifier » ; aucun `0 $` n'apparaît.
- [ ] Avec l'horloge avancée de 15 puis 46 jours : « relevé ancien », puis « à vérifier ».
- [ ] Un clic sur un modèle ouvre `cout-appel-llm` avec ce modèle.

### 9. `compteur-tokens` et `fenetre-contexte`
**Bloqué par :** 5.
- [ ] Sur 5 textes (français, anglais, code, émojis, vide), le compte égale celui de `tiktoken`, enregistré comme référence.
- [ ] Un modèle hors de la liste d'encodages prouvés affiche « estimation ». Aucun coefficient inventé : on donne le compte `o200k_base` et on le dit.
- [ ] L'encodage n'est chargé que sur ces pages ; sa taille compressée est mesurée et notée dans la PR.
- [ ] Un texte de 1 Mo respecte la limite de 2 s ou donne un message clair.
- [ ] `fenetre-contexte` réserve la place de la réponse et signale un dépassement.

### 10. `cout-agent`
**Bloqué par :** 6. Même module de prix que le ticket 6.
Modèle de calcul : `C1 = S + u`, `Ci = Ci-1 + o + u`. Avec cache, le tour i lit `Ci-1` et écrit `Ci − Ci-1`.
- [ ] S = 1 000, u = 100, o = 200, 3 tours, prix fictifs du ticket 6 : **0,0144 $** sans cache, **0,0105 $** avec.
- [ ] Un tour : le cache coûte plus cher que sans, et l'outil le dit.
- [ ] Le palier long s'applique au tour où le contexte le dépasse.
- [ ] Contexte maximal dépassé : le tour fautif est nommé.
- [ ] L'hypothèse « cache toujours trouvé » est affichée.

### 11. `nettoyeur-prompt`
**Bloqué par :** 1.
- [ ] Clés au format OpenAI, Anthropic, GitHub et AWS, JWT, clé privée PEM, e-mail et IPv4 sont masqués. Valeurs de test factices, assemblées dans le test pour ne pas déclencher l'analyse de secrets.
- [ ] Une même valeur reçoit toujours le même repère (`[EMAIL_1]`).
- [ ] Un SHA Git, un UUID et une version `1.2.3.4` précédée de `v` ne sont pas masqués.
- [ ] Caractères invisibles retirés et comptés ; blocs de code non reformatés.
- [ ] La mention « aide, pas une garantie » est toujours visible.

### 12. Rafraîchissement automatique
**Bloqué par :** 5, plus l'accord de chief sur la fusion automatique ([dashboard](dashboard.md), section 4).
- [ ] Rien de neuf : aucune PR. Relevé de 7 jours ou prix changé : une PR.
- [ ] Taux de change ou étoiles seuls : aucune PR.
- [ ] Variation de plus de 30 %, modèle disparu, ou fichier hors `data/` : label `donnees-a-relire`, pas de fusion.
- [ ] Deux passages le même jour ne créent pas deux PR.
- [ ] Le mode `DRY_RUN=1` est celui par défaut.
- [ ] Un échec est visible par chief, avec le nom de la source.

---

## Lot 3

### 13. Dashboard, onglet VPS
**Bloqué par :** 8, 12.
- [ ] OVH : codes exacts, prix sans engagement, hors taxes ; un code absent déclenche une alerte.
- [ ] Scaleway : prix horaire × 730, marqué « calculé » ; un prix à 0 est `absent`.
- [ ] Devise d'origine en premier, conversion en second.
- [ ] Hetzner : saisie manuelle datée ou « à vérifier ».
- [ ] Conditions d'utilisation des trois API relues ; lien et conclusion dans la PR.

### 14. Dashboard, onglet Observabilité
**Bloqué par :** 8, 12.
- [ ] Faits GitHub et faits manuels distingués à l'écran.
- [ ] `NOASSERTION` n'est jamais affiché ; la licence vient du fichier lu, avec son URL.
- [ ] Chaque quota garde l'unité de l'éditeur. Dépôt archivé ou sans version depuis 12 mois : signalé.
- [ ] Un fait de plus de 45 jours est signalé.

### 15. `validateur-yaml` et `validateur-kubernetes`
**Bloqué par :** 1.
- [ ] Erreur d'indentation : ligne et colonne exactes. Clé dupliquée : alerte. `pays: no` : alerte YAML 1.1.
- [ ] Bombe d'alias YAML : refus rapide.
- [ ] Deployment avec `replica:` au lieu de `replicas:` : champ inconnu, chemin donné.
- [ ] Deux documents, un seul fautif : le bon est nommé. CRD : « non vérifiée », pas « correcte ».
- [ ] Trois dernières versions mineures de Kubernetes ; schémas servis par notre domaine, chargés à la demande.
- [ ] Validateurs Ajv compilés au build ; aucune violation de CSP.
- [ ] Licence de `yannh/kubernetes-json-schema` lue avant copie (l'API dit `NOASSERTION`). En cas de doute, générer depuis l'OpenAPI de Kubernetes.

### 16. `analyse-dockerfile`
**Bloqué par :** 1.
- [ ] 12 règles, chacune avec un Dockerfile fautif, un correct, et l'URL de la documentation Docker qui la justifie.
- [ ] Multi-étapes, suites de ligne et heredoc lus correctement.
- [ ] Aucun code ni texte repris de hadolint (GPL-3.0).

### 17. `docker-run-vers-compose`
**Bloqué par :** 1.
- [ ] Ports, volumes, variables, réseau, redémarrage, nom, utilisateur et limites convertis.
- [ ] Guillemets et suites de ligne `\` gérés.
- [ ] Toute option non convertie est listée. `--privileged` et le montage de `docker.sock` déclenchent une alerte.
- [ ] En CI, `docker compose config` accepte chaque sortie.

### 18. `generateur-github-actions`
**Bloqué par :** 1.
- [ ] Modèles Node, Python et Docker ; `permissions: {}` puis droits par job ; `persist-credentials: false`.
- [ ] Actions épinglées par SHA de 40 caractères avec version en commentaire ; SHA datés dans `data/`.
- [ ] En CI, `actionlint` et `zizmor` acceptent toutes les combinaisons.

---

## Lot 4

### 19. `calculateur-chmod`, `env-json`, `generateur-gitignore`
**Bloqué par :** 1.
- [ ] `755` ↔ `rwxr-xr-x`, `4755` ↔ `rwsr-xr-x`, `1777` ↔ `rwxrwxrwt` ; alertes sur 777 et setuid.
- [ ] `.env` : guillemets, `export`, `=` dans la valeur, commentaire. Aller-retour sans perte. Clé dupliquée : alerte.
- [ ] `.gitignore` : fusion sans doublon et sans casser l'ordre des négations `!` ; commit source et date affichés.

### 20. `testeur-regex` et `comparateur-textes`
**Bloqué par :** 1.
- [ ] Groupes nommés et numérotés ; correspondance vide sans boucle infinie.
- [ ] `(a+)+$` sur 40 `a` suivis de `!` : arrêt en 2 s avec explication.
- [ ] Différences par ligne et par mot ; fins de ligne CRLF signalées ; textes identiques annoncés comme tels.
- [ ] Ajouts et retraits lisibles sans la couleur.

---

## Brief coder, prêt à coller

```text
Repo: /home/hermes/code/ohdji-tools. Start from main once the design PR is merged.
Mission: ticket <N> of docs/tickets.md. One ticket = one branch = one PR.

Read first: docs/spec-v1.md (sections 4 to 6), the ticket, and ADR-0001 and ADR-0002.
Add docs/dashboard.md for tickets 5, 6, 8, 12, 13 and 14.

Method:
1. Write the ticket's tests, run them, and see them fail for the right reason.
2. Implement the minimum that makes them pass.
3. Run lint, type check, unit tests, build, then Playwright against the image.
4. In the PR, map every acceptance criterion to its test (file::name) with real output.

Rules:
- The Outil interface in the spec is the contract. If it does not fit, stop and
  comment on the card; do not work around it.
- A tool never writes HTML, never reads the clock, never touches the network.
- No external request at runtime. No unsafe-inline or unsafe-eval in the CSP.
- No number without a source URL and a date. Zero means missing. Never guess a price.
- UI text in French; code, commits and PR in English.
- Do not copy code, text or branding from Jellykit, IT-Tools or hadolint.
- Pin exact dependency versions, and GitHub Actions by full SHA.
- No secret, real token or personal data, including in fixtures.
- Do not deploy, create accounts or buy anything. Do not merge.

Pattern to reuse (read, do not copy blindly): /home/hermes/code/soitsu-blog
(Astro, nginx, Dokploy). Differences: non-root nginx on port 8080, Node LTS,
strict CSP without unsafe-inline.
```

Lancer le ticket 1 seul. Une fois fusionné, les tickets 2, 3, 4 et 5 peuvent avancer en parallèle.
