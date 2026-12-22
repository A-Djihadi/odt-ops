# ADR-0002 : Un outil est un module profond

Statut : proposé, 22/12/2026

## Contexte
21 outils écrits un par un donneraient 21 interfaces, 21 façons d'afficher une erreur et plusieurs listes à tenir (menu, sitemap, compteur).

## Décision
- Un outil exporte un objet `Outil` : sa description et `executer(entree, contexte)`. Contrat complet dans la [spec](../spec-v1.md), section 5.
- `src/outils/index.ts` découvre les dossiers au build. Menu, pages, sitemap et compteur en sont **dérivés**.
- Un rendu unique affiche les champs et les sorties. Un nouveau besoin d'affichage ajoute un type de `Sortie`, jamais du HTML dans un outil.
- `executer` tourne toujours dans un Web Worker, arrêté puis relancé après 2 s.
- Horloge et données passent par `contexte`.

## Conséquences
- Ajouter un outil = un dossier. Le retirer = supprimer ce dossier et le slug dans `lies` ; un test signale tout lien mort.
- Les tests portent sur `executer` et survivent à un changement d'interface.
- Les outils à formulaire se ressemblent : c'est voulu. Les deux constructeurs suivent un second contrat, décrit dans l'[ADR-0008](0008-constructeur-visuel.md), avec le même registre, le même Worker et le même type `Resultat`.
- `cron-explique` et `cron-vers-systemd` partagent un module `src/lib/cron.ts`. Les schémas partagent `src/lib/graphe/` ([ADR-0007](0007-rendu-des-schemas.md)).

## Écarté
- **Un composant par outil** : souple, mais multiplie les écarts d'accessibilité et les tests.
- **Un système de plugins** : aucun tiers n'écrit d'outil.
- **Le Worker seulement pour les regex** : deux chemins d'exécution à tester au lieu d'un.
