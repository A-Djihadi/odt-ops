# ADR-0002 : Un outil est un module profond

Statut : proposé, 22/12/2026

## Contexte
19 outils écrits un par un donneraient 19 interfaces, 19 façons d'afficher une erreur et plusieurs listes à tenir (menu, sitemap, compteur).

## Décision
- Un outil exporte un objet `Outil` : sa description et `executer(entree, contexte)`. Contrat complet dans la [spec](../spec-v1.md), section 5.
- `src/outils/index.ts` découvre les dossiers au build. Menu, pages, sitemap et compteur en sont **dérivés**.
- Un rendu unique affiche les champs et les sorties. Un nouveau besoin d'affichage ajoute un type de `Sortie`, jamais du HTML dans un outil.
- `executer` tourne toujours dans un Web Worker, arrêté puis relancé après 2 s.
- Horloge et données passent par `contexte`.

## Conséquences
- Ajouter un outil = un dossier. Le retirer = supprimer ce dossier et le slug dans `lies` ; un test signale tout lien mort.
- Les tests portent sur `executer` et survivent à un changement d'interface.
- Les 19 outils se ressemblent : c'est voulu.
- `cron-explique` et `cron-vers-systemd` partagent un module `src/lib/cron.ts`. C'est le seul partage prévu au lot 1.

## Écarté
- **Un composant par outil** : souple, mais multiplie les écarts d'accessibilité et les tests.
- **Un système de plugins** : aucun tiers n'écrit d'outil.
- **Le Worker seulement pour les regex** : deux chemins d'exécution à tester au lieu d'un.
