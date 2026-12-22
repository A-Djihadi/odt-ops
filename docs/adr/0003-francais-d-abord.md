# ADR-0003 : Français d'abord, anglais ensuite

Statut : proposé, 22/12/2026

## Contexte
Le compte ohdji_dev est francophone. Des outils en français existent déjà (spec, section 7), et une traduction automatique en 31 langues, comme thejellykit.com, n'apporte pas d'explication de qualité.

## Décision
- v1 **en français uniquement**, à la racine : `/outils/cron-explique/`.
- Les textes longs vivent dans `fiche.fr.md`, les libellés communs dans `src/i18n/fr.ts`. Titres, champs et alertes restent dans `outil.ts`.
- Les termes que l'on cherche en anglais restent en anglais dans le titre : « Décodeur JWT (JWT decode) ».
- L'anglais viendra sous `/en/tools/<slug>/`, sans changer les URL françaises, avec `hreflang`.

## Déclencheur de l'anglais
Au relevé des 90 jours, si des requêtes anglaises apparaissent dans la Search Console, traduire les 5 outils les plus vus. Pas de traduction en bloc.

## Conséquences
- Ajouter l'anglais demandera d'extraire les textes de `outil.ts`. Coût accepté : préparer un système de traduction pour une seule langue compliquerait les 19 outils.

## Écarté
- **Deux langues dès la v1** : double la relecture sans preuve de demande.
- **Détection automatique de la langue** : gêne l'indexation et l'utilisateur.
