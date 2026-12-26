# Critique mesurée : maquettes du lot 2

Base : `design/lot2`, commit `e8469f3`, 26/12/2026. Direction Relais inchangée. Les numéros de ligne renvoient à `design/relais/`.

## Verdict par écran

| Écran | Verdict | Corrections |
|---|---|---|
| `comparateur.html` | À corriger | 1, 2, 3, 4, 11 |
| `manifest.html` | À corriger, structure validée | 1, 2, 9, 10, 11 |
| `infra.html` | **À corriger en premier** : le schéma dit quelque chose de faux | 1, 2, 3, 5, 6, 7, 11 |
| `validateur.html` | À corriger | 1, 2, 3, 8, 11 |
| `guides.html` | Prêt, avec une règle de publication (13) | 13 |
| `guide.html` | À corriger | 1, 12, 13 |
| `accueil-lot2.html` | À corriger, un libellé | 14 |

Les fondations tiennent : aucune erreur de mise en page mesurée, YAML valide, commandes k3d justes. Les défauts portent sur le sens du schéma, sur les états manquants et sur le mélange entre page et planche de démonstration.

## Corrections obligatoires

Aucune ne demande de nouvelle direction ni de nouvelle maquette. Coder les applique à l'intégration.

1. **Un seul motif de dépliant.** `summary` garde le triangle natif (`display: list-item`) : 9 dans le manifest, 4 dans le comparateur et le validateur, 3 dans l'infra, 1 dans le guide. Reprendre le « + / − » à droite avec filet de `src/styles/faq.css`, en une classe commune aux questions et aux groupes de réglages.
2. **Filet trop court.** `main article details` mesure 684 px à 1440, contre 1 090 px pour ses voisins du comparateur (l. 20) et du validateur, et 1 280 px de contenu dans le manifest et l'infra. Le filet doit prendre la largeur de la colonne ; seul le texte de la réponse reste limité à `--article`.
3. **Retirer les démonstrations de la page.** Voir « Publié ou référence ».
4. **Valeur retirée.** `comparateur.html` l. 19 et 29, `.change del code` : le signe « − » est dans l'élément barré et se confond avec la rature. Signe hors de `del`, valeur seule barrée. Même règle pour `ins` et pour les vues par ligne et par mot. Le même défaut existe déjà dans `src/ui/rendu.ts`, cas `segments`.
5. **Lien cassé mal placé.** `infra.html` l. 314 : `.broken` est sous le Secret `api-env`, on lit « le Secret pointe vers la ConfigMap ». Chaque dépendance doit partir du nœud des pods.
   Règle : sous les pods, une liste de dépendances sœurs, une ligne par lien, avec le moyen (`env`, `envFrom`, `volumes`), le type, le nom et l'état. Même forme à 390 et 1440 px. Cas de test : un pod avec ConfigMap, Secret et PVC, dont un absent.
6. **Applications non séparées à 390 px.** `.routes > div` : l'écart entre deux applications est à peine supérieur à l'écart entre deux nœuds d'une même chaîne. Mettre chaque application dans une `section` avec un titre à son nom et un filet.
7. **Le tracé « une chaîne par application » ne couvre pas la fixture du ticket 13.** Dans `microservices-demo` (12 Deployments, 12 Services, 11 ServiceAccounts, aucun Ingress), `frontend` a deux Services et `loadgenerator` n'en a aucun. Prévoir : plusieurs entrées vers les mêmes pods, pods sans Service, Service sans pod, ressource isolée. Écrire « 11 ressources lues, non dessinées » pour les ServiceAccounts, sans les cacher.
8. **Validateur : deux outils, deux pages.** `validateur.html` l. 10 à 13 : un seul titre « Valider du YAML » et deux boutons de vue pour deux slugs. Chaque route a son `h1`, son `title` et sa fiche. Un lien mène à l'autre outil. L'en-tête du résultat dit « 1 erreur, 1 non vérifiée », sinon la ressource non vérifiée passe pour correcte. Ajouter une ressource personnalisée (`kind: Widget`) à l'exemple : la maquette ne montre que sa définition (CRD).
9. **Libellés de ports.** `manifest.html` l. 13 : « Conteneur » et « Service » ne disent pas ce qu'on saisit. Écrire « Port du conteneur » et « Port du Service ».
10. **L'effet d'un réglage doit se voir.** À 1440x900, le bloc de code montre 18 lignes sur 101. La demande de CPU est à la ligne 37, le HPA à la ligne 93 : on modifie sans voir le changement. Faire défiler le `pre` jusqu'à la première ligne modifiée et marquer cette ligne, sans déplacer le focus ni la page. Afficher le refus du HPA (`#valid`, l. 144) en `danger` : il est aujourd'hui en texte neutre.
11. **États manquants.** Liste au tableau suivant.
12. **Mention interne.** `guide.html` l. 10 : « Création à vérifier en CI. Relecture en attente. » ne sort jamais. Publier « Testé avec k3d 5.9.0. Relu le JJ/MM/AAAA. », avec la date de l'en-tête du guide. Sans date, le build exclut le guide.
13. **Guides non prêts.** Un guide non relu n'apparaît ni dans l'index, ni dans le sitemap, ni dans `llms.txt`, ni sur l'accueil. « Voir les quatre guides » (`accueil-lot2.html`) est calculé sur les guides publiés. Le guide doit aussi citer ses sources k3d : le ticket 15 parle de liens externes, la maquette n'en a aucun.
14. **Accueil.** `accueil-lot2.html` l. 11 et 20 : « GitHub Actions et GitLab CI » devient faux dès l'arrivée d'Azure et de Jenkins (t_5cc106f2). Dériver le libellé des cibles enregistrées, ou écrire « GitHub, GitLab, Azure, Jenkins » quand elles sont en ligne.

## Tickets 9 et 12 à 15 : ce qui a sa place, ce qui manque

| Ticket | Présent à l'écran | Manque |
|---|---|---|
| 9 | Vues chemin, ligne et mot ; CRLF ; textes identiques ; ordre des clés ; refus 1,1 Mo et binaire ; doublon ; règle des listes | YAML ou JSON illisible d'un côté ; nom du fichier chargé et moyen de le retirer ; plusieurs documents, dont un ajouté ou retiré en entier ; message « même sens, formats différents » pour YAML contre JSON ; `apiVersion` dans l'exemple, alors que le rapprochement en dépend |
| 12 | Exemple, HPA avec et sans, refus sans CPU, Secret par son nom, validation, copie, « Ouvrir dans… » | Erreurs de nom (RFC 1123), de port et de quantité ; comment activer ou retirer probes, ConfigMap, Secret et PVC ; validation en cours ou indisponible ; schéma avec ConfigMap, Secret et PVC |
| 13 | Ports, port nommé résolu, lien cassé, refus, Compose, trois exports, lecture textuelle | Points 5 à 7 ; plusieurs namespaces ; plusieurs réseaux Compose (un seul nom en en-tête) ; état vide |
| 14 | Ligne et colonne, clé dupliquée, `no`, alias, champ inconnu avec chemin, trois versions, chargement et échec du schéma | Ressource personnalisée ; arrivée par « Ouvrir dans… » (« Manifest reçu du générateur ») ; tout est correct ; clé dupliquée en `danger` alors que le ticket dit alerte |
| 15 | Index, quatre entrées, un article, commandes à copier, question | Trois articles à écrire ; sources ; date de relecture ; lien direct de l'infra vers le guide `ingress` |

Critères sans place à l'écran, à prouver par test : aucune requête réseau au dépôt, `sessionStorage` vide, `matchExpressions`, `kubeconform`, Trivy, CSP, JSON-LD.

## Publié ou référence

| Bloc | Décision |
|---|---|
| Comparateur : « Que compare la vue par chemin ? » | **Publié**, dans la fiche |
| Comparateur : « Exemples de résultats et de refus », « Avant la comparaison », « États des commandes » | **Référence**. Chaque état s'affiche seulement quand il se produit |
| Infra : « Limites et refus » | **Référence**. Les limites (1 Mo, 300 ressources, Helm et Kustomize non rendus) vont en une phrase dans la fiche |
| Infra : « Lire les dépendances » ; manifest : « Lire les liens » | **Publié**, produit depuis le graphe |
| Validateur : « Voir la ligne en erreur » | **Publié**, seulement s'il y a une erreur |
| Validateur : « Autres diagnostics », « Exemples d'erreurs » | **Référence** |
| Toutes les questions en `h2` | **Publié**, par `Faq.astro` |
| `.forced-hover`, `.forced-focus`, `lot2.js` | **Référence**, jamais dans `src/` |

## Mesures

Chromium, 7 écrans, 390x844 et 1440x900, clair et sombre : 118 états contrôlés (page initiale, dépliants ouverts, chaque vue, chaque volet mobile, valeurs de 86 caractères injectées). Un témoin volontairement fautif a été détecté pour la largeur, les cibles, le contraste et le chevauchement.

| Contrôle | Résultat |
|---|---|
| Débordement horizontal | 0 |
| Cibles sous 44 px | 0 |
| Textes qui se chevauchent, y compris avec valeurs longues | 0 |
| Contraste du texte affiché, minimum | 5,68:1 en clair (`b` dans la ligne en erreur), 8,05:1 en sombre |
| Contour des champs et des boutons | 7,39:1 en clair, 9,10:1 en sombre |
| Focus | 3 px partout, ordre identique au DOM, aucun retour en arrière |
| Ressources externes, `style=` | 0 |
| Tiret cadratin, « etc. » | 0 |

Contrastes recalculés depuis `tokens.json`, plus faible fond utilisé :

| Jeton | Clair | Sombre |
|---|---|---|
| `text` | 13,66 | 11,94 |
| `muted` | 6,37 | 7,09 |
| `accent` | 5,73 | 8,05 |
| `danger` | 6,21 | 8,50 |
| `warning` | 6,82 | 8,42 |
| `on-accent` | 6,66 | 10,17 |

**Hors jetons** : `lot2.css` l. 26 (`100vh`), l. 94 et 95 (facteurs `/ 2` et `* .75`). À passer en jetons si ces règles sont reprises. Les seuils des `@media` ne peuvent pas être des variables CSS.

**Limite de la preuve de monteur** : `design/check.py` ne lit ni `lot2.css`, ni les sept pages du lot 2, et son motif ne cherche pas `vh`. Son « QA OK » ne dit rien de ce lot. Les mesures ci-dessus le remplacent. Safari, VoiceOver et iPhone physique : non testés ici.

## Cas difficiles

- **12 ressources à 390 px** : tout est lisible sans zoom ni débordement, page de 2 422 px de haut. Échec sur la séparation et sur l'origine du lien cassé (5 et 6).
- **Sans la couleur** : réussi pour le lien cassé (libellé et pointillé) et pour les ajouts (signe, souligné). À reprendre pour les retraits (4).
- **Générateur à 1440x900** : schéma et code restent à l'écran pour chaque champ, tous dépliants ouverts. Le schéma tient en entier. La ligne modifiée, elle, est souvent hors du cadre (10).

## Grille anti-slop

| Point | Constat |
|---|---|
| Dégradés | Un seul, la trame de points `--grid` du schéma, déjà dans Relais. Fonctionnel, accepté |
| Verre dépoli, emoji | Aucun |
| Grilles de cartes identiques | Aucune : l'accueil et les guides sont en lignes |
| Slogans creux | Aucun |
| Accent décoratif | Non : liens, actions, sélection et clés de code |
| Surtitres | Un par page, qui donne la catégorie. Accepté si coder en fait un lien vers la catégorie |
| Numéros décoratifs | Aucun |

## Exactitude technique

- **Manifest** : identique à `docs/references/application.k8s.yaml` après lecture YAML. `kubeconform -strict` : 4 documents valides en 1.36, 1.37 et 1.38. Trivy : 0 alerte HIGH ou CRITICAL. Sans HPA : 3 documents, `replicas: 2`.
- **Infra** : 12 ressources valides dans les trois versions. Sélecteurs, ports nommés et références justes. Seul le dessin est faux.
- **Validateur** : `replica` est bien en ligne 20, colonne 3, et refusé par le schéma.
- **Kubernetes 1.38 est publiée** (`stable.txt` : v1.38.0). Les trois dernières mineures sont 1.38, 1.37 et 1.36 : la liste est juste.
- **k3d 5.9.0** : `version`, `cluster list`, `create --config`, `stop` et `delete` existent. `atelier.yaml` est accepté par `k3d config migrate`. Aucun cluster créé : la CI du ticket 15 doit le faire.
- **À savoir** : k3d 5.9.0 lance k3s v1.35.5 par défaut, hors des trois versions du validateur. Le guide `ingress` doit fixer une image k3s 1.36 ou plus récente, ou l'écrire.

## Brief d'intégration pour coder

Lu dans `src/` : le code actuel ne peut pas afficher ces écrans sans les changements suivants.

1. **Saisie.** `Champ` n'a que `texte` et `choix`, et `[slug].astro` rend un `input` d'une ligne. Ajouter un type multiligne avec dépôt de fichier facultatif. Même chemin pour le dépôt et le bouton ; taille lue sur `File.size` avant toute lecture.
2. **Limite de taille.** `src/worker/executeur.ts` compte 1 Mo sur toute l'entrée en JSON. Deux fichiers de 0,6 Mo seraient refusés, alors que la page annonce 1 Mo par fichier. Compter par champ.
3. **Erreurs.** `Resultat` porte `ligne` et `colonne`, mais `resultatVersNœuds` ne les affiche pas. Ajouter deux sorties : `differences` et `diagnostics`.
4. **Lecture YAML unique.** Un module `src/lib/yaml.ts` pour les cinq outils : multi-documents, limite d'alias, positions sur le fichier entier, clés dupliquées. Avec `yaml` 2.9.1, l'erreur d'indentation de l'exemple sort en ligne 3, **colonne 1** ; la maquette annonce la colonne 2, celle de `port`. Viser le premier caractère non blanc et le tester.
5. **Schéma : un graphe, deux rendus.** L'outil produit un `Graphe`. L'écran le rend en HTML par application, l'export passe par `versSvg` et `versMermaid`. Ne pas afficher le SVG de dagre à 390 px.
6. **Brique graphe à compléter.** `versSvg` ne dessine ni flèche, ni libellé, ni groupe, et le lien cassé n'y diffère que par la couleur. `disposer` ignore un lien dont la cible manque : créer un nœud « absent ». Deux liens entre les mêmes nœuds se confondent, faute de nom d'arête. Mermaid reçoit l'identifiant brut : en produire un sûr.
7. **Limite de 300.** Compter les ressources lues, pas les nœuds « absents » ajoutés, sinon 300 ressources et un lien cassé sont refusées.
8. **Secrets.** Retirer les valeurs avant de construire le graphe, pas à l'affichage. Test sur la page, le SVG et Mermaid.
9. **« Ouvrir dans… ».** Lire, effacer, puis analyser à l'arrivée. Afficher la provenance.
10. **Styles.** Reprendre les composants utiles de `lot2.css` dans `src/styles/`, avec les neuf jetons. Ne pas copier `lot2.js`.
11. **Tests à garder** : mesures de cette critique dans `tests/design.spec.ts` (largeur, cibles, chevauchement avec valeurs longues), sur chaque nouvelle page et dans WebKit.

## Découpage conseillé en PR

Six PR, une par résultat visible. Estimations fondées sur les cartes coder déjà closes de ce projet : 1,12 à 3,43 $ pour un gros morceau, environ 0,50 $ pour une retouche.

| Ordre | PR | Dépend de | Contenu | Coût estimé |
|---|---|---|---|---|
| 1 | `validateur-yaml` (ticket 14, première moitié) | Fusion de t_5cc106f2 conseillée | Lecture YAML commune, champ multiligne, sortie `diagnostics`, dépliant unique | 2 $ |
| 2 | `comparateur-textes` (ticket 9) | 1 | Dépôt de fichier, limite par champ, sortie `differences`, signe hors rature | 2,50 $ |
| 3 | `visualiseur-infra` (ticket 13) | 1, 2 | Brique graphe complétée, rendu par application, exports, Compose | 3,50 $ |
| 4 | `validateur-kubernetes` (ticket 14, seconde moitié) | 1 | Schémas des trois versions, Ajv compilé, réception de « Ouvrir dans… » | 2,50 $ |
| 5 | `generateur-manifest` (ticket 12) | 3, 4 | Constructeur, validation sur place, envoi vers les deux outils | 3 $ |
| 6 | Guides k3d (ticket 15) | 5, action A6 | Registre des guides, CI avec cluster, quatre articles | 2 $ |

**Total : 15,50 $, fourchette 12 à 19 $.** Prévoir un plafond par carte à environ 1,5 fois l'estimation.

- **Dépendance absente de `docs/tickets.md`** : le ticket 12 n'y est bloqué que par le 6. La spec demande la validation sur la même page : il dépend donc aussi du 14.
- **Parallèle** : la PR 4 peut avancer avec la 2 ou la 3. Les fusions restent une par une, car toutes touchent `src/lib/types.ts` et `src/ui/rendu.ts`.
- **Accueil** : chaque PR ajoute sa propre ligne, le registre est dérivé. Pas de PR dédiée. La correction 14 va avec la première PR qui suit t_5cc106f2.
- **Risque principal** : la PR 3. Si elle dépasse, sortir Compose dans une PR suivante.
- **Schémas de la PR 4** : l'API GitHub ne reconnaît pas la licence de `yannh/kubernetes-json-schema`, selon le ticket 14. Je recommande de générer depuis l'OpenAPI de Kubernetes, comme le ticket le prévoit en cas de doute.
- **Bloquant humain** : la PR 6 peut être codée, mais aucun guide ne sort avant la relecture de Djihadi (A6).
- **Après chaque PR** : contrôle de fidélité par monteur, comme au lot 1.
