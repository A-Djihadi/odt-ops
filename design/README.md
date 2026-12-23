# ODT Ops — Relais

Décision du 23 décembre 2026 : **Relais**. [Registre et ses captures](archive/registre/) restent consultables pour historique, hors livrables à servir. Les deux anciennes planches comparatives `proof*` y sont aussi. [Critique avant corrections](critique.md).

[Accueil](relais/accueil.html) · [Constructeur](relais/pipeline.html) · [Cron](relais/cron.html) · [Trois gates](relais/gates.html) · [États](relais/etats.html)

## Intégration

- Modifier uniquement [tokens.json](relais/tokens.json) pour les valeurs. `python design/tokens.py` produit [tokens.css](relais/tokens.css), point d’entrée qui importe [ui.css](ui.css) et les adaptations à 1 120, 800 et 380 px. `color-scheme: light dark`, mode système sans stockage. Aucune dépendance distante.
- Sept corps : 12, 14, 16, 18, 24, 32, 40 px ; interlignes 1,1 / 1,45 / 1,6. Échelle des espacements de 4 à 64 px. Surtitres et étapes en ODT Sans 14, sans capitales forcées. Numéros des outils supprimés, compteurs sans zéro initial. Le tracé d’accueil et la marque sont neutres.
- WOFF2 mesurés sur disque : ODT Sans Regular **28 972 o**, Bold **28 232 o**, JetBrains Mono Regular **14 328 o**. Total **71 532 octets**, sous le plafond de 120 000. [Licences OFL, sources et renommage](fonts/LICENSES.md). Pas de ligatures pour le code.
- [États clairs](captures/relais-etats-light-390.png) · [sombres](captures/relais-etats-dark-390.png). Danger, Attention, Info et Succès nommés. Cron : alerte sur `0 3 1 * 1`, erreur de minute reliée au champ par `aria-describedby`. Ajout, retrait et recherche distingués par signe ou soulignement. Lien cassé pointillé et nommé. Bouton désactivé, chargement, sélection et confirmation de copie. La planche fige « Copié » ; sur Cron le bouton reprend son libellé après 2 s, sans changer de largeur, si le navigateur autorise la copie.

## Schéma — [ADR-0009](../docs/adr/0009-modele-de-pipeline.md)

[Exemple](captures/relais-pipeline-dark-390.png) : **7 jobs en 5 étapes** (2 + 2 + 1 + 1 + 1), conformes au [YAML](relais/pipeline.yml). Build et artefact sont dans le même job, comme approbation et déploiement. Chaque flèche passe d’une étape à la suivante ; aucune entre jobs pairs. Tab parcourt les boutons dans l’ordre des rangs. Entrée ou Espace sélectionne le job (`aria-pressed`), garde le focus et affiche ses blocs sous le schéma. Contour de sélection couleur texte, focus décalé couleur accent, tous deux de 3 px. Les dépendances se lisent aussi en texte.

[Variante à trois gates, clair](captures/relais-gates-light-390.png) · [sombre](captures/relais-gates-dark-390.png). Semgrep s’ajoute à Gitleaks et Trivy uniquement dans cette démonstration. Sur ordinateur, trois colonnes. À 800 px et moins, **repli vertical dans un seul cadre** marqué « 3 jobs en parallèle », sans flèches internes. Titres 16 px, détails 12 px, au moins 12 px libres à droite ; retour à la ligne plutôt que troncature ou réduction du graphe. Le code se déroule avec la page sur mobile.

## Contrastes WCAG AA

Calcul sRGB sans arrondi avant comparaison, sur page, panneau et teinte. Minima ci-dessous ; texte testé aussi sur les deux fonds d’alerte, danger et attention sur leur teinte respective, bouton sur accent et survol. Seuil texte 4,5:1 ; focus 3:1. `line` ne sert qu’à la décoration ; les champs utilisent `muted` ou `danger`.

| Mode | Texte | Secondaire | Accent / focus | Danger | Attention | Texte du bouton |
|---|---:|---:|---:|---:|---:|---:|
| Clair | 13,66 | 6,37 | 5,73 | 6,21 | 6,63 | 6,66 |
| Sombre | 11,94 | 7,09 | 8,05 | 7,67 | 7,94 | 10,17 |

## Contrôle reproductible

Depuis la racine, avec Chromium Playwright installé ou `CHROMIUM` désignant son exécutable :

```sh
uv run --with playwright --with pillow --with pyyaml python -B design/check.py
```

[Captures](captures/) Chromium 159.0.8154.6 : accueil, pipeline et cron à 390 × 844 et 1 440 × 900 CSS, clair et sombre, facteur 2. À 390 px également : code, trois gates et planche d’états en pleine hauteur. Le contrôle vérifie la génération des tokens, les contrastes, les polices, les tailles des PNG, les requêtes locales, la largeur de page, les cibles de 44 px, le parcours clavier des jobs et la copie sur Cron. Largeurs supplémentaires : 360 et 720 px.

**Limites :** maquettes HTML, pas le site. Le script local démontre sélection et copie. Recherche, édition du pipeline, changement de cible, génération, calcul cron et validation dynamique restent à intégrer. Les vues mobiles utilisent des ancres. Ni exécution CI, ni essai sur iPhone physique ou VoiceOver. Vérifier ces interactions et le lecteur d’écran sur le produit intégré.

## Grille anti-slop — autoévaluation des maquettes : 7/7

- [x] Aplats et filets ; pas de néon, aurore ni verre dépoli.
- [x] Pas d’emoji ni de bibliothèque d’icônes ; marque CSS et tracé original.
- [x] Un accès principal puis un index en lignes, pas de grille de cartes répétées.
- [x] Actions explicites : « Copier la phrase », « Lire les dépendances ».
- [x] Accent réservé aux actions, états actifs, contrôles et clés YAML ; états dessinés dans les deux modes.
- [x] Code monospace contrasté, jobs et blocs distingués, dépendances lisibles au clavier et en texte.
- [x] Recherche, schéma et résultat cron visibles dès le premier écran à 390 px.
