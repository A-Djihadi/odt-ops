# Sécurité

Règles à tenir et preuve attendue pour chacune. Décision : [ADR-0011](adr/0011-securite.md). Tickets : 1, 2 et 8.

## 1. Ce qu'on protège

| Risque | Exemple | Protection |
|---|---|---|
| Fuite d'un secret collé | JWT, `.env`, Secret Kubernetes | CSP, aucun stockage, aucun script tiers |
| Texte piégé qui bloque la page | Bombe YAML, regex explosive, fichier énorme | Web Worker, limites |
| Texte piégé qui s'exécute | `<script>` dans un nom de ressource | Échappement, jamais de HTML brut |
| Code généré dangereux | Nom de job contenant une commande | Liste blanche, échappement par langage |
| Dépendance ou action compromise | Trivy, mars 2026 ([GHSA-69fq-xp46-6x23](https://github.com/aquasecurity/trivy-action/security/advisories/GHSA-69fq-xp46-6x23)) | Lockfile, SHA, digests |
| Secret commité dans un dépôt public | Clé oubliée | gitleaks et protection à l'envoi |

## 2. En-têtes du site

| En-tête | Valeur |
|---|---|
| `Content-Security-Policy` | Celle de l'[ADR-0001](adr/0001-site-statique-sans-backend.md), sans exception |
| `Strict-Transport-Security` | `max-age=31536000`, sans `includeSubDomains` ni `preload` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `no-referrer` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=(), usb=()` |
| `Cross-Origin-Opener-Policy` | `same-origin` |

`frame-ancestors 'none'` est dans la CSP. Les en-têtes sont présents aussi sur les 404 : nginx ne les ajoute pas aux erreurs sans l'option `always`.

## 3. Textes collés et fichiers déposés

- **Avertissement visible** à côté du champ, sur tout outil qui peut recevoir un secret : « Rien n'est envoyé ni enregistré. Par prudence, colle un exemple plutôt qu'un vrai secret de production. »
- **Schémas et exports** : les valeurs d'un Secret ne sont jamais affichées, seulement ses clés.
- **Aucun stockage**, sauf le passage unique entre deux outils décrit dans l'ADR-0011.

| Limite | Valeur | Au-delà |
|---|---|---|
| Taille d'un texte ou d'un fichier | 1 Mo, vérifiée avant lecture | Refus avec la taille |
| Temps de calcul | 2 s | Worker arrêté puis relancé |
| Alias YAML | 100 (`maxAliasCount`) | Refus « trop d'alias » |
| Documents YAML | 200 | Refus |
| Nœuds d'un schéma | 300 | Message à la place du schéma |

Interdits dans le code, vérifiés par le lint : `eval`, `new Function`, `innerHTML` et équivalents, `fetch` hors du chargeur de données du site.

Aucun Jenkinsfile ni pipeline n'est lu en v1 : le constructeur écrit, il ne lit pas.

## 4. Dépôt public

| Contrôle | Réglage |
|---|---|
| Secrets | gitleaks 8.30.1 en CI sur tout l'historique ; *secret scanning* et *push protection* de GitHub |
| Dépendances | `package-lock.json` obligatoire, `npm ci --ignore-scripts` puis scripts autorisés un par un ; Dependabot pour npm, docker et github-actions |
| Code | CodeQL, JavaScript et TypeScript |
| Workflows | `permissions: {}` puis droits par job, SHA complets, `actionlint` et `zizmor`, pas de `pull_request_target` |
| Image | Bases par digest, utilisateur non-root, Trivy : échec sur HIGH ou CRITICAL corrigeable |
| `main` | PR obligatoire, contrôles verts, ni push forcé ni suppression |
| Signalement | `SECURITY.md` : signalement privé GitHub, sinon l'e-mail de l'éditeur |

Trivy et gitleaks tournent dans leur image épinglée par digest, comme dans le [pipeline de référence](references/pipeline.github.yml).

## 5. Données du dashboard

`scripts/refresh-data.mjs` ne lit que des API publiques, **sans secret**. Ouvrir la PR utilise l'accès `gh` déjà présent sur le serveur : le script ne le lit pas et ne l'affiche pas. Si une source exige un jour une clé, seul le nom de la variable entre dans le dépôt.

## 6. Contrôle de l'historique, 22/12/2026

- gitleaks 8.30.1 sur les 6 commits antérieurs à cette version : **aucun secret**.
- Auteur et committer : « Djihadi Ahamdy » partout. Le premier commit porte `djihadi.ahamdy@gmail.com`, les suivants l'adresse `noreply` de GitHub. Cette adresse deviendra publique ; elle figure de toute façon dans les mentions légales.
- Avant le premier envoi vers GitHub, chief relance gitleaks sur toutes les branches.

## 7. Ce que ça ne garantit pas

- Une extension du navigateur peut lire la page.
- La CSP bloque les envois par script, pas un clic volontaire sur un lien externe.
- Une analyse sans alerte ne prouve pas l'absence de faille.
- Traefik peut journaliser des IP : à vérifier sur le serveur (ticket 8).
