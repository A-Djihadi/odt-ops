# ODT Ops — deux pistes pour la v1

**Je recommande Relais.** Sur ordinateur on ajoute à gauche, on vérifie les dépendances au centre et on lit le YAML à droite. Sur téléphone, les mêmes repères verts relient le contrôle choisi au schéma. Registre met davantage en valeur les explications, mais demande de parcourir le constructeur de droite à gauche.

| Piste | Accueil | Pipeline | Cron | À comparer sur téléphone |
|---|---|---|---|---|
| Relais | [Catalogue](relais/accueil.html) | [Constructeur](relais/pipeline.html) | [Expression](relais/cron.html) | [Schéma](captures/relais-pipeline-dark-390.png) · [Code](captures/relais-pipeline-code-dark-390.png) |
| Registre | [Catalogue](registre/accueil.html) | [Constructeur](registre/pipeline.html) | [Expression](registre/cron.html) | [Schéma](captures/registre-pipeline-light-390.png) · [Code](captures/registre-pipeline-code-light-390.png) |

## Relais — poste de travail

- La recherche et les catégories encadrent un accès direct au constructeur.
- Le tracé de l’accueil reprend les bifurcations du graphe, avec une trame de points réservée au schéma.
- Le vert pétrole signale les actions, les clés YAML et les contrôles de sécurité, également identifiés par du texte.

Lato 400/700 pour les titres et l’interface, Liberation Mono 400 pour les données. Rayons 6/10 px, ombre `0 2px 4px #0000000a` limitée aux surfaces de travail et à la recherche. [CSS](relais/tokens.css) · [JSON](relais/tokens.json).

## Registre — manuel de terrain

- Un sommaire en marge et des filets structurent le catalogue comme un index technique.
- Les titres à empattements distinguent le français courant des valeurs à copier.
- Le code ouvre la lecture sur ordinateur. Le rouge brique ponctue la page sans signifier une erreur.

Liberation Serif 700 pour les titres, Lato 400/700 pour l’interface, Liberation Mono 400 pour les données. Angles 0/2 px, aucune ombre. [CSS](registre/tokens.css) · [JSON](registre/tokens.json).

### Palette et mesures WCAG

Ratios sur le fond de page, puis **minimum** sur les trois surfaces (page, panneau, teinte). `--focus` reprend `--accent` avec un contour plein de 3 px décalé de 2 px. Calcul sRGB dans [check.py](check.py), sans arrondir avant les tests. AA : texte ≥ 4,5:1 ; indicateur ≥ 3:1.

| Piste / mode | Fond · panneau · teinte | Texte : page / min | Secondaire : page / min | Accent et focus : page / min |
|---|---|---|---|---|
| Relais clair | `#f3f6f7` `#ffffff` `#e0f2ed` | `#11242b` 14,75 / 13,80 | `#435961` 6,81 / 6,37 | `#006956` 6,13 / 5,73 |
| Relais sombre | `#101619` `#171f23` `#193631` | `#f1f6f7` 16,74 / 11,94 | `#b2c2c7` 9,94 / 7,09 | `#68e0bd` 11,28 / 8,05 |
| Registre clair | `#faf7ef` `#fffdf7` `#f4e7de` | `#26221e` 14,75 / 13,03 | `#625548` 6,74 / 5,95 | `#982f1d` 7,11 / 6,28 |
| Registre sombre | `#1e1b19` `#272320` `#412b24` | `#fbf3e7` 15,56 / 11,95 | `#d8c8b7` 10,49 / 8,06 | `#ffab91` 9,37 / 7,20 |

Les deux pistes utilisent l’échelle 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 px. Mode automatique `prefers-color-scheme`. Polices TTF locales non modifiées : [Lato](fonts/Lato-LICENSE.txt) et [Liberation Mono et Serif](fonts/Liberation-LICENSE.txt), SIL Open Font License 1.1. Poids bruts : Lato 657 212 + 657 188 octets, Mono 319 624, Serif 370 196 (Registre seulement). Pour la production, préférer des versions WOFF2 libres auto-hébergées et remesurer le chargement.

## Relecture et intégration

Ouvrir les HTML avec leurs fichiers voisins, sans serveur ni JS. Feuille commune [ui.css](ui.css), couleurs propres à chaque dossier. Aucun script, style en ligne, stockage ni requête réseau. Les ancres mobiles ne contiennent que le nom de la vue. À 1 120 px ou moins, la palette passe sous le plan de travail ; jusqu’à 800 px, présentation par ancres Blocs / Ordre / Schéma / Code. Le graphe continue sous le premier écran à 390 px : on fait défiler plutôt que de réduire les libellés.

**États statiques**, pas une application. Navigation, choix de vue, détails et téléchargement de l’exemple sont natifs. Recherche, copie, recalcul, sélection des nœuds, déplacements et changement de cible restent à brancher. Le SVG positionné à la main montre le rendu attendu de dagre ; prévoir les mêmes actions au clavier, annonce des déplacements et restitution du focus. L’équivalent texte est sous le graphe. Le YAML reprend [la référence GitLab](../docs/references/pipeline.gitlab-ci.yml), avec Gitleaks et Trivy séparés dans l’étape `security`, sans Semgrep ni Hadolint. Syntaxe lue par PyYAML, sans exécution ni validation GitLab. Le cron est figé au 23 décembre 2026 à midi, heure de Paris.

[Captures](captures/) : `{relais|registre}-{accueil|pipeline|cron}-{light|dark}-{390|1440}.png` et `*-pipeline-code-*-390.png`. 390 × 844 et 1 440 × 900 CSS, facteur 2, soit 780 × 1 688 et 2 880 × 1 800 pixels. Chromium 159.0.8154.6 via Playwright 1.66.1, émulation tactile mobile, pas un essai sur Brave iOS physique. Vérifier encore VoiceOver et les interactions réelles avant livraison du site.

Depuis la racine, avec Chromium Playwright installé (ou `CHROMIUM` pointant sur son exécutable) :

```sh
uv run --with playwright --with pillow --with pyyaml python design/check.py
```

La commande régénère les PNG, teste également 360 et 720 px, les ratios, le premier focus clavier, les cibles visibles au chargement (44 × 44 minimum), les vues mobiles, la structure du graphe et l’absence de requête externe. Ce contrôle ne certifie pas l’accessibilité de l’application future.

## Grille anti-slop

- [x] Aplats et filets. Ni néon, ni aurore, ni verre dépoli.
- [x] Aucun jeu d’icônes ni emoji. Marques géométriques CSS et tracés SVG originaux.
- [x] Sommaire, accès principal et lignes d’index hiérarchisés, sans grille de cartes à ombre.
- [x] Actions explicites : « Ouvrir le constructeur », « Copier la phrase », « Lire les dépendances ».
- [x] Un accent par piste. Survol souligné ou fond renforcé, focus décalé, Annuler désactivé à bordure discontinue.
- [x] Mono et clés YAML contrastées dans les deux modes, 9 blocs dont 2 gates nommées, liens orientés et description textuelle.
- [x] Recherche, schéma ou résultat cron visible dès le premier écran mobile, sans grand bandeau promotionnel.
