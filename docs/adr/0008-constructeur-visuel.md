# ADR-0008 : Un constructeur visuel, deux modes, trois pages

Statut : proposé, 22/12/2026

## Contexte
Djihadi veut « du click and drop » : un bouton « Add security gate », le choix de l'outil, puis le code et le schéma. Le même geste sert à composer un manifest Kubernetes. Le contrat `Outil` (formulaire → résultat) ne sait pas décrire une composition de blocs.

## Décision

### Fusionner la brique, pas les pages
| Page | Forme | Modèle | Sortie |
|---|---|---|---|
| `constructeur-pipeline` | Constructeur | Étapes → jobs → blocs | YAML, Jenkinsfile ou shared library, schéma |
| `generateur-manifest` | Constructeur | Application Kubernetes et ses options | Manifest, schéma |
| `visualiseur-infra` | `Outil` ordinaire | Aucun : lit un texte collé | Schéma |

Un seul écran à deux modes mélangerait deux vocabulaires et deux recherches Google. Une seule brique évite d'écrire deux éditeurs.

```ts
interface Constructeur<M> extends Fiche {
  cibles: { id: string; titre: string }[]
  catalogue: Bloc[]                       // title, family, option fields (same Champ type as Outil)
  exemple: M
  appliquer(m: M, a: Action): { ok: true; modele: M } | { ok: false; raison: string }
  graphe(m: M): Graphe
  generer(m: M, cible: string): Resultat  // same Resultat type as Outil
}
type Action =
  | { type: 'ajouter'; bloc: string; ou: Position }
  | { type: 'deplacer'; id: string; ou: Position }
  | { type: 'regler'; id: string; options: Record<string, string> }
  | { type: 'retirer'; id: string }
```

`appliquer`, `graphe` et `generer` sont des fonctions pures. Bouton, clavier et glisser-déposer produisent la **même** `Action`. Annuler = revenir au modèle précédent.

### Pas de bibliothèque de canvas
| Option | Poids gzip mesuré | Constat |
|---|---|---|
| `@xyflow/react` 13.1.0 et React | 153 Ko | CSP respectée ; nœuds [accessibles au clavier](https://reactflow.dev/learn/advanced-use/accessibility) ; impose React |
| `@xyflow/svelte` 2.1.0 et Svelte | 92 Ko | CSP respectée ; impose Svelte |
| **Brique graphe et `sortablejs` 1.15.7** | **30 Ko** (17 + 13), hors notre code | CSP respectée ; aucun framework |

Les bibliothèques Flow servent à placer des nœuds et à tirer des liens librement. Ici, la position et les liens **découlent** du modèle (ADR-0009). Les autoriser produirait des pipelines que Jenkins ne sait pas exprimer.

### L'écran
1. Palette de blocs par famille : un clic ajoute, un glisser place.
2. Composition : étapes en colonnes, jobs et blocs en listes HTML réordonnables.
3. Schéma cliquable : un nœud ouvre les options du bloc.
4. Code en direct, avec Copier et Télécharger.

- **Clavier** : tout se fait par boutons (ajouter, monter, descendre, changer de job, retirer). Le glisser est un confort. Chaque déplacement est annoncé par une zone `aria-live`.
- **Mobile, 360 px** : palette, composition, schéma et code deviennent des onglets. Les boutons remplacent le glisser.
- **Budget** : 100 Ko gzip de JavaScript au plus sur ces pages, vérifié en CI.

## Difficulté
| Élément | Diff. | Tickets |
|---|---|---|
| Brique graphe | M | 5 |
| Constructeur et 2 premières technos | L | 6, 7 |
| Technos suivantes | M chacune | 10, 11 |
| Générateur de manifest sur la même brique | M, contre L s'il était séparé | 12 |
| Visualiseur d'infra | L, surtout la résolution des liens | 13 |

## Écarté
- **Un seul écran à deux modes** : voir plus haut.
- **Forcer le constructeur dans `Outil`** : il faudrait sérialiser le modèle dans un champ texte.

## À revoir si
Les utilisateurs demandent des dépendances libres entre jobs. Svelte Flow est alors le premier candidat.
