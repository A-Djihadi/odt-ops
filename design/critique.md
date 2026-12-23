# ODT Ops : critique mesurée des deux pistes

Relecture du commit `43aa7d8`, le 23/12/2026. Chromium 159.0.8154.6 sans écran, Playwright 1.65.2. **Pas testé : Brave sur un vrai iPhone, VoiceOver.**

## Verdict

**Relais, avec 5 corrections.** Les corrections 1 à 4 passent avant le ticket 1 (fondation). La 5 passe avant le ticket 5 (brique graphe).

- **Relais** : l'ordre de lecture suit le geste (ajouter, vérifier, lire le code), et le vert laisse le rouge libre pour les erreurs.
- **Registre est écarté** pour trois raisons :
  1. Son accent brique `#982f1d` se confond avec un rouge d'erreur, sur un site dont l'intérêt est justement d'alerter.
  2. Au clavier, sur ordinateur, le focus part à droite (palette, x = 1155), passe au centre (668), puis finit à gauche (code, 458). C'est l'inverse de la lecture.
  3. Avis, pas mesure : ivoire, titres à empattements et brique forment une combinaison très courante dans les interfaces générées par IA. C'est le risque que Djihadi veut éviter.

Le vert menthe sur fond presque noir de Relais est lui aussi un choix répandu. Le mode clair, vert pétrole, a plus de caractère. Ce sont les corrections 3 et 4 qui éloignent le plus Relais d'un rendu générique.

## Mesures

### Fidélité des captures
Les 24 captures principales (2 pistes, 3 pages, 2 modes, 2 tailles) ont été refaites : **0,000 % de pixels différents**. Les 4 captures « code » n'ont pas été comparées pixel à pixel, seulement regardées.

### Contrastes, recalculés depuis `tokens.css`
Minimum sur les trois surfaces (`--bg`, `--panel`, `--tint`). Seuils AA : 4,5 pour le texte, 3 pour le focus.

| | Texte | Secondaire | Accent et focus | Texte sur bouton accent |
|---|---|---|---|---|
| Relais clair | 13,80 | 6,37 | 5,73 | 6,66 |
| Relais sombre | 11,94 | 7,09 | 8,05 | 10,17 |
| Registre clair | 13,03 | 5,95 | 6,28 | 7,61 |
| Registre sombre | 11,95 | 8,06 | 7,20 | 9,44 |

Tout passe, et les chiffres du README sont exacts. `--line` (1,26 à 1,95) ne convient qu'aux séparateurs décoratifs. Les champs utilisent bien `--muted` pour leur bordure.

### Toucher, clavier, sécurité

| Contrôle | Résultat |
|---|---|
| Cibles tactiles | Aucune sous 44 × 44 px, y compris panneaux dépliés, à 360, 390 et 1440 px |
| Débordement horizontal | Aucun à 360, 390 et 1440 px |
| Focus visible | Contour plein de 3 px sur **tous** les arrêts (21 sur le constructeur en 1440 px) |
| Nœuds du schéma au clavier | **Impossible** : le SVG est en `role="img"`, aucun nœud ne reçoit le focus |
| CSP de l'ADR-0001, servie en en-tête | Aucune violation, aucune requête externe, aucun style ni script en ligne |
| `color-scheme` | **Absent** : les contrôles natifs (liste déroulante, barres de défilement) ne sont pas déclarés compatibles avec le mode sombre |

### Polices

| Fichier | TTF actuel | WOFF2 réduit au latin et aux flèches |
|---|---:|---:|
| Lato Regular | 657 212 o | 42 644 o |
| Lato Bold | 657 188 o | 42 312 o |
| Liberation Mono | 319 624 o | 19 896 o |
| Liberation Serif Bold (Registre) | 370 196 o | 24 292 o |

Relais charge aujourd'hui 1,63 Mo de polices. Une fois réduit : environ 105 Ko.

**Licence :** Lato et Liberation ont un nom réservé (OFL, clause 3). Une version réduite est une version modifiée : elle doit porter un autre nom. Lecture de non-juriste.

## Grille anti-slop

| # | Point | Relais | Registre | Preuve |
|---|---|---|---|---|
| 1 | Ni néon, ni aurora, ni verre dépoli | Tenu | Tenu | `ui.css` : aucun flou ; un dégradé pour la trame de points (`#schema`), un pour la marque de Registre |
| 2 | Pas d'emoji, un jeu d'icônes ou aucun | Tenu | Tenu | Aucun emoji ; marques en CSS (`.brand i`), tracé SVG (`.art`) |
| 3 | Pas de grille de cartes identiques | Tenu | Tenu | `*-accueil-*` : un accès principal (`.feature`), puis des lignes (`.row`) |
| 4 | Pas de textes creux | Tenu | Tenu | « Copier la phrase », « Lire les dépendances » |
| 5 | Un accent utilisé avec intention, états dessinés | **Échec** | **Échec** | Hover, focus et disabled existent. Mais l'accent colore aussi les numéros 01 à 14 (`.row code`), dont la plupart sur des lignes sans lien. Ni sélection, ni erreur, ni alerte |
| 6 | Code et schémas de premier rang | **Échec** | **Échec** | Code lisible dans les deux modes. Mais le schéma n'est pas celui que le modèle produira (correction 5), et « Gate · dépendances » s'arrête à 4 unités du bord du nœud |
| 7 | Densité d'outil pro | Tenu | Tenu | Constructeur à 390 px : le schéma commence à y = 379 (Relais) et 384 (Registre) sur 844 |

**Hors grille, mais visible :** chaque page ouvre sur un surtitre mono en capitales espacées (`small`), et les listes sont numérotées 01, 02, 03 sans que l'ordre ait un sens. Ce sont deux tics fréquents des interfaces générées.

## Corrections obligatoires (Relais)

À faire par monteur sur `design/ui`. coder n'a aucune décision visuelle à prendre (ticket 1), donc tout doit être dans `design/` avant lui.

### 1. Compléter les tokens
`ui.css` contient **21 tailles de texte écrites en dur** et n'utilise qu'une seule fois `var(--space-…)`. Or le ticket 1 impose un lint qui refuse les tailles en dur.

- [ ] Sept tailles : `--text-xs` 12, `--text-sm` 14, `--text-md` 16, `--text-lg` 18, `--text-xl` 24, `--text-2xl` 32, `--text-3xl` 40 px. Interlignes : `--leading-tight` 1.1, `--leading-body` 1.45, `--leading-code` 1.6.
- [ ] Conversion : 11 et 12 → xs ; 13 à 15 → sm ; 16 → md ; 18 à 21 → lg ; 22 à 25 → xl ; 26 à 32 → 2xl ; au-delà → 3xl. Exceptions : `.lead` en md ; `h1` en 2xl sous 800 px. Les titres d'accueil et du constructeur tiennent sur une ligne à 360 px dans cette taille.
- [ ] Marges et espacements pris dans l'échelle `--space-*`.
- [ ] `color-scheme: light dark` sur `:root`.
- [ ] `tokens.json` devient la source, `tokens.css` en est généré. Les deux sont identiques aujourd'hui, mais tenus à la main.

### 2. Dessiner les états manquants
Le contrat `Resultat` (spec, section 5) prévoit des erreurs, trois niveaux d'alerte et des segments marqués. Rien n'existe pour eux.

| Token | Clair | Sombre | Contraste minimal mesuré |
|---|---|---|---|
| `--danger` | `#a8201a` | `#ffb4ab` | 6,21 / 7,67 |
| `--danger-tint` | `#fbe9e7` | `#40211f` | texte dessus : 13,66 / 13,24 |
| `--warning` | `#7a4700` | `#f5c26b` | 6,63 / 7,94 |
| `--warning-tint` | `#fbf0dc` | `#382b12` | texte dessus : 14,19 / 12,65 |

- [ ] **Alerte** : fond teinté, sans barre colorée à gauche, niveau écrit en toutes lettres (« Danger », « Attention », « Info »). « Info » utilise `--panel` et `--line`.
- [ ] **Champ en erreur** (`aria-invalid="true"`) : bordure de 2 px `--danger`, message dessous en `--text-sm`, qui nomme le champ.
- [ ] **Segments** : ajout en `--tint` avec « + », retrait en `--danger-tint` avec « − », trouvé en `--warning-tint` souligné.
- [ ] **Sélection** d'un bloc ou d'un nœud : contour de 3 px `--text`, distinct du vert des gates.
- [ ] **Lien cassé** : trait `--danger` en pointillés, avec libellé.
- [ ] **Copié** : le bouton affiche « Copié » pendant 2 s, sans changer de largeur.
- [ ] Une planche `design/relais/etats.html` montre ces états, capturée à 390 px dans les deux modes. La page cron y figure avec une alerte et avec une erreur.

### 3. Retirer les tics
- [ ] Surtitres et étiquettes (`small`, `.stage`) en police d'interface, `--text-sm`, sans capitales forcées ni espacement de lettres.
- [ ] Plus de numéros 01 à 14 devant les outils. Compteurs sans zéro initial : 5 et 2, pas 05 et 02.
- [ ] L'accent est réservé aux actions, à la page ou l'onglet actif, aux gates et aux clés de code.

### 4. Remplacer et alléger les polices
- [ ] Mono : **JetBrains Mono** 400 (OFL, sans nom réservé dans sa ligne de copyright) à la place de Liberation Mono, dont le dessin rappelle la machine à écrire. Ajouter `font-variant-ligatures: none` : sans cela, `==` s'affiche comme un seul signe.
- [ ] Partir du fichier complet : la version latine de Fontsource (21 168 o) n'a ni `→`, ni `↔`, ni `≥`, ni `≤`.
- [ ] Lato réduit, renommé « ODT Sans » dans le fichier et dans le CSS. Garder les textes de licence.
- [ ] Trois fichiers WOFF2, **120 Ko au total au plus**. Retirer les TTF de ce que sert le site.

### 5. Rendre le schéma réalisable (avant le ticket 5)
La maquette dessine 9 blocs, dont Build → Artefact et Approbation → Déploiement côte à côte. Dans l'[ADR-0009](../docs/adr/0009-modele-de-pipeline.md), ces paires sont **un seul job**. dagre 3.1.5 ne place d'ailleurs pas côte à côte deux nœuds reliés : avec les 9 blocs, il produit une colonne de 360 × 672.

- [ ] **Un nœud = un job**, ses blocs dans la ligne de détail. L'exemple passe à 7 nœuds. Mesuré avec dagre : 360 × 482, presque la hauteur de la maquette (476).
- [ ] Au moins 12 unités libres à droite du texte ; au-delà, texte coupé par « … » et version complète dans l'équivalent texte.
- [ ] Jamais de texte de schéma sous 11,5 px. Avec 3 gates en parallèle, un schéma ajusté à l'iPhone descend à 8,4 px, et à 6,3 px avec 4. Au-delà de 2 colonnes, il garde son échelle et défile dans son cadre.
- [ ] Un nœud est focalisable et porte un nom accessible ; le SVG n'est plus en `role="img"`. Activer un nœud sélectionne le job et ouvre ses blocs.

### Conseillé, non bloquant
- Placer Schéma avant Composition dans le DOM : à 1440 px, le focus descend à y = 876 puis remonte à 810.
- Sur iPhone, laisser le code se dérouler avec la page. Le cadre actuel de 525 px défile dans une page qui défile déjà.
- Sur la page du constructeur, raccourcir le texte d'introduction, qui occupe six lignes à 390 px.

**Aperçu :** les corrections 3 et 4, avec `h1` à 32 px, ont été essayées sur Relais par surcharge CSS. Aucun débordement à 360 ni 390 px, et « Validateur YAML et conversion JSON » tient enfin sur une ligne à 390 px. L'image est jointe à la carte Kanban.

## Faisabilité

| Sujet | Constat |
|---|---|
| Astro statique (ADR-0001) | Faisable : HTML et CSS simples, aucun framework. Régler `build.inlineStylesheets: 'never'`, sinon Astro peut insérer de petits styles dans la page, que la CSP bloque |
| Polices et CSP | `default-src 'self'` suffit pour des fichiers servis par le site. Pas de police en `data:` |
| SVG et thèmes (ADR-0007) | La maquette colore le SVG par des classes de `ui.css` : exporté seul, il perdrait ses couleurs. Solution sans changer l'interface : `versSvg` écrit les couleurs **claires** en attributs (`fill`, `stroke`), lues dans `tokens.json`, **et** une classe. Dans la page, le CSS l'emporte sur l'attribut (vérifié dans Chromium) et gère le mode sombre. L'export reste clair |
| Liens du schéma | Le bus commun entre étapes est juste : chaque job attend toute l'étape précédente. dagre donne les positions ; le bus se trace à partir des rangs |
| Onglets mobiles | Les ancres `:target` servent à la démonstration. En production : vrais onglets, sans entrée dans l'historique |
| Fusion | `design/ui` se fusionne avec `design/v1` sans conflit (essai à blanc) |

## Brief coder, à coller dans le ticket 1

À lancer une fois les corrections 1 à 4 livrées et `design/ui` fusionnée.

```text
Design integration: track "Relais". Part of ticket 1, do it before cron-explique UI.

Read: design/critique.md, design/relais/ (tokens, cron.html, etats.html), ADR-0001,
ADR-0011. Ignore design/registre/.

Precondition: design/relais/tokens.json contains text-*, leading-*, danger, warning;
design/relais/etats.html exists. If not, stop and comment on the card.

Build:
- design/relais/tokens.json is the only source. scripts/tokens.mjs generates
  src/styles/tokens.css from it. Never edit the generated file.
- src/styles/base.css: elements, focus, form controls. Component styles live next to
  their component in src/ui/. Port only what cron-explique and the site shell need;
  do not copy design/ui.css as a whole, and no .registre rule.
- Fonts: the three WOFF2 files from design/fonts/, served from our origin, with
  font-display: swap. Ship their licence texts through THIRD_PARTY_NOTICES.
- astro.config: build.inlineStylesheets = 'never'.
- src/ui/ renders every Alerte level, the error branch of Resultat, and the
  "Copié" state, exactly as shown in etats.html.
- Theme follows prefers-color-scheme. No toggle, no storage.
- Footer text comes from ticket 1, not from the mockup.
- Nav and counters derive from the registry. Never link a tool that does not exist.

Do not: add a colour, size, font, shadow, icon or animation. If something is missing
in design/, stop and comment on the card.

Acceptance (tests/design.spec.ts runs against the built image):
- [ ] Regenerating tokens.css leaves no diff. A changed value in the CSS alone fails CI.
- [ ] Lint refuses a hard-coded colour, font-family or font-size outside tokens.css.
      A bad fixture proves it fails.
- [ ] Contrast computed from tokens.json, both modes, on bg, panel and tint:
      text, muted, accent, danger, warning >= 4.5; focus >= 3. danger and warning
      also >= 4.5 on their own tint; on-accent >= 4.5 on accent and hover.
- [ ] At 360, 390 and 1440 px: no horizontal scroll; every visible control
      is >= 44x44 px.
- [ ] Tabbing through cron-explique: every stop has a visible 3 px outline, and the
      order matches the reading order.
- [ ] The three fonts load from our origin, <= 120 KB in total. No CSP violation.
- [ ] Computed color-scheme on :root is "light dark".
- [ ] An invalid cron shows the error state linked to its field by aria-describedby;
      "0 3 1 * 1" shows the "Attention" alert.
- [ ] Screenshots of cron-explique (example, alert, error) at 360 and 1440 px, both
      modes, attached to the PR next to the mockups. List every difference.
```
