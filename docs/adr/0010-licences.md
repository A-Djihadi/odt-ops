# ADR-0010 : Apache-2.0 pour le code, CC-BY-4.0 pour le contenu

Statut : accepté par Djihadi, 22/12/2026. Lecture de non-juriste.

## Contexte
Djihadi veut une licence qui oblige à le nommer, et a choisi CC-BY-4.0. Creative Commons [déconseille ses licences pour du logiciel](https://creativecommons.org/faq/). Il en faut donc deux.

## Décision
| Partie | Licence | Attribution |
|---|---|---|
| Code : `src/`, `scripts/`, `tests/`, configuration, `docs/references/` | **Apache-2.0**, fichiers `LICENSE` et `NOTICE` | « Copyright 2026 Djihadi Ahamdy » |
| Contenu : fiches, guides, `docs/` (hors `references/`), sélection et mise en forme de `data/` | **CC-BY-4.0**, fichier `LICENSE-CONTENT` | « Djihadi Ahamdy » |
| Code **produit** par les outils pour l'utilisateur | Aucune condition | Aucune : c'est écrit sur la page |
| Nom et logo ODT Ops | Hors licence | – |

### Fichiers
- `LICENSE` : texte officiel d'[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0.txt), copié sans modification.
- `NOTICE`, contenu exact (puis l'avis des schémas Kubernetes copiés, voir « Données et code tiers ») :

  ```text
  ODT Ops
  Copyright 2026 Djihadi Ahamdy
  ```

- `LICENSE-CONTENT` : texte officiel de [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/legalcode.txt), copié sans modification. Le périmètre et le crédit sont écrits dans le `README.md`.
- `package.json` : `"license": "Apache-2.0"`.
- **Pas d'en-tête de licence dans chaque fichier** : `LICENSE` et `NOTICE` à la racine suffisent, et un en-tête répété serait à entretenir partout.
- Pied de page de chaque page : « © 2026 Djihadi Ahamdy · Code : Apache-2.0 · Contenu : CC-BY-4.0 », avec un lien vers chaque licence.

## Ce que chaque licence impose vraiment
| | MIT | Apache-2.0 | CC-BY-4.0 |
|---|---|---|---|
| Garder le nom dans les copies | Oui, avis de copyright | Oui, avis de copyright et contenu du `NOTICE` | Oui, crédit, lien vers la licence |
| Signaler les modifications | Non | Oui, dans les fichiers modifiés | Oui |
| Licence de brevets | Non | Oui | Non |
| Usage commercial permis | Oui | Oui | Oui |
| **Afficher le nom à l'écran d'un site dérivé** | Non | Non | Un crédit par un moyen raisonnable, pour le contenu |

**Aucune licence libre courante n'oblige à afficher « Djihadi Ahamdy » sur la page d'un clone du code.** Apache-2.0 est retenue car le `NOTICE` porte son nom et doit suivre les copies. MIT serait plus courte et suffirait presque.

## Données et code tiers
| Source | Licence lue | Compatible ? |
|---|---|---|
| LiteLLM, fichier de prix | MIT hors `enterprise/` | Oui, en gardant l'avis MIT |
| models.dev | MIT | Oui, en gardant l'avis MIT |
| `github/gitignore` | CC0-1.0 | Oui |
| Schémas `yannh/kubernetes-json-schema` | Apache-2.0 : fichier `LICENSE` relu le 29/12/2026 (en-tête « Copyright (C) 2017 Gareth Rushgrove, Yanh Hamon », puis le texte d'Apache-2.0). L'API GitHub dit `NOASSERTION` à cause de cet en-tête, pas d'un doute sur la licence | Oui. Copie au commit `d1c4696e`, versions v1.36.8, v1.37.4 et v1.38.0, dans `data/kubernetes/`, descriptions retirées. Avis dans `NOTICE` |
| Taux de la BCE | [Conditions propres](https://www.ecb.europa.eu/services/using-our-site/disclaimer/html/index.en.html) : citer la BCE, dire si la donnée est modifiée | Oui, mais **hors CC-BY** |
| API GitHub, OVHcloud, Scaleway, Vultr, Linode | Conditions d'utilisation non lues | **À confirmer** avant publication (tickets 23 et 24) |
| Bibliothèques : dagre, sortablejs, jsondiffpatch (MIT), `yaml` (ISC), `diff` (BSD-3-Clause) | npm | Oui, avis à garder |
| Documentation GitLab | CC BY-SA 4.0 (`doc/`) | **Ne pas copier** : partage à l'identique. Citer par lien |

Les données tierces gardent leur licence : CC-BY ne couvre que notre travail de sélection et de présentation. `THIRD_PARTY_NOTICES` est généré au build et servi par le site.

## À revoir si
Djihadi veut empêcher les clones fermés : il faudrait l'AGPL-3.0, une autre décision.
