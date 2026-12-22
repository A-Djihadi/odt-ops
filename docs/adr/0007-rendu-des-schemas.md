# ADR-0007 : Schémas en SVG maison, disposés par dagre

Statut : proposé, 22/12/2026

## Contexte
Trois outils dessinent un graphe : le constructeur de pipeline, le générateur de manifest et le visualiseur d'infra. La politique de sécurité (ADR-0001) interdit `unsafe-inline`.

J'ai construit une page minimale par bibliothèque (esbuild, minifiée) et je l'ai ouverte dans Chromium avec notre CSP :

| Bibliothèque | Licence | Poids gzip | CSP stricte |
|---|---|---|---|
| `mermaid` 13.0.0 | MIT | 911 Ko | **violation** (style inséré) |
| `cytoscape` 3.35.1 | MIT | 142 Ko | **violation** (style inséré) ; dessine dans un canvas, donc muet pour un lecteur d'écran |
| `elkjs` 0.12.2 | EPL-2.0 ou GPL-3.0+ | 440 Ko | passe ; calcule les positions, ne dessine pas |
| `@dagrejs/dagre` 3.1.5 | MIT | **17 Ko** | passe ; calcule les positions, ne dessine pas |

Mermaid est mesuré en un seul fichier ; un découpage à la demande réduirait ce poids, pas la violation.

## Décision
- **Une brique unique, `src/lib/graphe/`**, qui cache dagre :

```ts
interface Graphe { sens: 'LR' | 'TB'; noeuds: Noeud[]; liens: Lien[]; groupes: Groupe[] }
interface Noeud  { id: string; titre: string; detail?: string; genre: string; groupe?: string; alerte?: string }
interface Lien   { de: string; vers: string; libelle?: string; etat?: 'ok' | 'casse' }
interface Groupe { id: string; titre: string }

disposer(g: Graphe): GrapheDispose      // positions, pure
versSvg(d: GrapheDispose): string       // standalone SVG, presentation attributes only
versMermaid(g: Graphe): string          // text to copy, the library is not shipped
```

- Le SVG n'utilise ni `style=` ni `<style>`. Tout texte y est échappé.
- PNG : le navigateur dessine ce SVG dans un canvas, à partir d'une URL `data:` déjà permise par la CSP.
- Chaque schéma a son **équivalent texte** : la liste des nœuds et de leurs liens.
- Au-delà de 300 nœuds, un message remplace le schéma.

## Conséquences
- Le schéma de l'exemple est produit au build, donc visible sans JavaScript.
- On dessine nous-mêmes flèches, cadres et textes longs. C'est le prix à payer, limité à trois genres de graphe.
- Une sortie `{ type: 'graphe' }` s'ajoute au contrat `Outil`.

## À revoir si
dagre donne des schémas illisibles sur les fixtures réelles. ELK est alors le remplaçant, derrière la même interface.
