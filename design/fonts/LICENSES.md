# Polices locales de Relais

Les trois versions modifiées sont redistribuées sous **SIL Open Font License 1.1**. Conserver les avis et les textes complets avec les fichiers, y compris dans les notices de distribution.

- `ODTSans-Regular.woff2` et `ODTSans-Bold.woff2` : Lato 2.015, Copyright (c) 2011–2015 by tyPoland Lukasz Dziedzic, nom réservé « Lato ». [Licence et notice Debian](Lato-LICENSE.txt). Sources TTF non modifiées conservées dans `../archive/registre/`. Dérivé renommé ODT Sans (famille, identifiant, nom complet, PostScript) ; les mentions légales restent intactes.
- `JetBrainsMono-Regular.woff2` : JetBrains Mono 2.305, Copyright 2020 The JetBrains Mono Project Authors. [Licence et copyright](JetBrainsMono-LICENSE.txt). Aucun nom réservé déclaré. Source complète locale du projet JetBrainsMono, sans recours à un CDN.

Sous-ensembles FontTools, WOFF2 : latin de base et Latin-1, Œ/œ, Ÿ, accents combinatoires français, ponctuation, euro, flèches, comparateurs et coche (✓ U+2713, JetBrains Mono seulement — Lato ne la contient pas). Ligatures de programmation retirées. U+202F (espace fine insécable) n'existe pas dans JetBrains Mono : le site la normalise en U+00A0 à la source (`src/lib/cron.ts`). Le cmap exact de chaque police est déversé dans `cmap.json` (`scripts/fonts-cmap.py`) pour le test permanent `tests/polices.spec.ts`. Les polices de l’archive Registre ne sont pas à déployer.
