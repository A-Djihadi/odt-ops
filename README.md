# ODT Ops

Boîte à outils DevOps, IA et automatisation, gratuite et en français. Tout se passe dans le navigateur : rien n'est envoyé, rien n'est conservé.

Pièce maîtresse : un constructeur visuel de pipelines CI/CD. On ajoute des blocs, on obtient le code et le schéma.

## Licence et crédit

- **Code** (`src/`, `scripts/`, `tests/`, configuration, `docs/references/`) : licence **Apache-2.0** ([`LICENSE`](LICENSE)). Copyright 2026 Djihadi Ahamdy ([`NOTICE`](NOTICE)).
- **Contenu** (fiches, guides, `docs/` hors `references/`, sélection et mise en forme de `data/`) : licence **CC-BY-4.0** ([`LICENSE-CONTENT`](LICENSE-CONTENT)). Crédit à porter : **« Djihadi Ahamdy »**.
- Le **code produit par les outils** pour l'utilisateur (pipelines, manifests) n'impose aucune condition : c'est écrit sur chaque page.
- Les **données et bibliothèques tierces** gardent leur licence : `THIRD_PARTY_NOTICES` est généré au build et servi par le site.

Détail : [ADR-0010](docs/adr/0010-licences.md).

## Développement

```sh
npm ci
npm run check      # lint + typecheck + tests unitaires + build
npm run dev        # serveur local
npm run test:e2e   # Playwright contre le conteneur (BASE_URL)
```

- Node LTS requis (≥ 22). Astro, sortie statique, TypeScript strict.
- Les tests unitaires (Vitest) portent sur `executer()` ; les tests du site (Playwright) sur l'image construite.
- `scripts/tokens.mjs` génère `src/styles/tokens.css` depuis `design/relais/tokens.json` : ne pas éditer le fichier généré.

## Contenu

- [Spec](docs/spec-v1.md), [tickets](docs/tickets.md), [sécurité](docs/securite.md), [ADR](docs/adr/).

Par Djihadi Ahamdy.
