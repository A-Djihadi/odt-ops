# ADR-0004 : Une page utile par outil

Statut : proposé, 22/12/2026

## Contexte
La recherche est le canal naturel d'un outil précis. Des sites bien plus gros occupent déjà les requêtes génériques.

## Décision
- **Une URL par outil**, avec un HTML complet sans JavaScript : titre, résumé, exemple avec son résultat, explication, pièges, sources, outils liés.
- L'exemple et son résultat sont produits au build par `executer`, avec une horloge fixe. Ils ne peuvent donc pas mentir.
- `<title>` et description uniques, `canonical`, `sitemap.xml`, données structurées `WebApplication`. Le JSON-LD est un bloc de données non exécuté ; sa compatibilité avec la CSP se vérifie au ticket 1.
- Viser les requêtes en français et les cas précis (« masque sous réseau /26 ») plutôt que « json formatter ».
- `SITE_URL` est le seul endroit où figure le domaine.
- **Pas de pages générées en masse** : une page n'existe que si un humain a relu sa fiche.

## Changement de domaine
Si un domaine est acheté plus tard : changer `SITE_URL`, rediriger `tools.ohdji.dev` en 301 page à page, déclarer le changement dans la Search Console.

## Écarté
- **Application à page unique** : contenu invisible sans JavaScript, une seule URL.
- **`ohdji.dev/outils`** : lie le déploiement de deux dépôts. Le sous-domaine reste indépendant.
