# Dashboard comparatif

Relevés du 22/12/2026. Les chiffres cités ici servent à justifier la conception ; le site lira ses propres relevés, jamais ce document.

## 1. Ce qu'on compare

| Onglet | Lignes | Colonnes | Question à laquelle il répond |
|---|---|---|---|
| **LLM par API** | Environ 20 modèles choisis, 6 éditeurs | Entrée, sortie, lecture et écriture du cache, palier long contexte, contexte, sortie max., statut, date | Quel modèle pour mon budget ? |
| **VPS** | Environ 12 offres, 4 hébergeurs en automatique | vCPU, RAM, disque, prix mensuel hors taxes sans engagement, devise, zone | Où héberger un petit projet ? |
| **Observabilité LLM** | Langfuse, Opik, Phoenix, LangWatch, Helicone, OpenLIT, MLflow | Licence, auto-hébergement, dernière version, étoiles, offre gratuite, premier palier payant | Quoi installer pour suivre mes agents ? |

Aucun score, aucun « meilleur choix » : on trie et on filtre. L'onglet LLM ouvre `cout-appel-llm` avec le modèle choisi.

## 2. Sources vérifiées

### LLM

| Source | État le 22/12/2026 | Rôle |
|---|---|---|
| [LiteLLM, fichier de prix](https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json) | 200, 7 686 entrées, dont 6 250 avec un champ `source` ; MIT hors dossier `enterprise/` ; paliers longs présents (`…_above_272k_tokens`) | Source A |
| [models.dev](https://models.dev/api.json) | 200, 330 fournisseurs ; dépôt [MIT](https://github.com/anomalyco/models.dev) | Source B |
| Pages des éditeurs : [Anthropic](https://platform.claude.com/docs/en/about-claude/pricing), [OpenAI](https://developers.openai.com/api/docs/pricing), [Google](https://ai.google.dev/gemini-api/docs/pricing), [Mistral](https://docs.mistral.ai/inference/pricing) | URL citées par Koïno, non ouvertes par moi | Arbitre humain en cas de désaccord |
| [OpenRouter](https://openrouter.ai/api/v1/models) | 200, 487 modèles, sans clé | **Non retenue** pour les prix |
| [BCE, taux du jour](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml) | 200, 1 € = 1,0690 $ le 22/12/2026 | Conversion en euros |

**Essai de croisement sur les données réelles.** J'ai comparé les prix d'entrée et de sortie des modèles OpenRouter de 6 éditeurs (Anthropic, OpenAI, Google, Mistral, DeepSeek, xAI) :

- 151 modèles côté OpenRouter, **81 retrouvés dans les deux autres sources** en rapprochant les noms ;
- 68 identiques partout, 11 avec un écart, 2 sans prix dans models.dev ;
- sur ces 11, LiteLLM et models.dev s'accordent 4 fois et se contredisent 7 fois (4 Gemini Flash, 3 DeepSeek).

Exemple : `gemini-3.8-flash` en entrée vaut 0,75 $ chez LiteLLM, 1,50 $ chez models.dev, 0,825 $ chez OpenRouter. [Koïno](https://www.koino.fr/outils/cout-api-llm) explique l'écart : 0,75 $ est un tarif valable jusqu'au 31/12/2026, puis 1,50 $.

Trois règles en découlent :

1. **Pas de rapprochement par nom.** Chaque modèle suivi porte ses identifiants exacts dans chaque source, saisis à la main.
2. **Pas de moyenne ni de choix silencieux.** Un désaccord s'affiche.
3. **Zéro n'est pas « gratuit ».** Des modèles Gemma sont à 0 dans deux sources et payants dans la troisième. Zéro ou absent = « à vérifier ».

### VPS

| Hébergeur | Source | État | Décision |
|---|---|---|---|
| OVHcloud | [Catalogue public VPS](https://api.ovh.com/1.0/order/catalog/public/vps?ovhSubsidiary=FR) | 200, sans clé, EUR | Automatique |
| Scaleway | [Catalogue produits](https://api.scaleway.com/product-catalog/v2alpha1/public-catalog/products?page_size=100&product_types=instance&zone=fr-par-1) | 200, sans clé, EUR **par heure** | Automatique |
| Vultr | [Plans](https://api.vultr.com/v2/plans) | 200, sans clé, USD | Automatique |
| Akamai (Linode) | [Types](https://api.linode.com/v4/linode/types) | 200, sans clé, USD | Automatique |
| Hetzner | [API prix](https://api.hetzner.cloud/v1/pricing) | **401**, clé requise | Saisie manuelle, sinon « à vérifier » |
| DigitalOcean | [API tailles](https://api.digitalocean.com/v2/sizes) | **401**, clé requise | Hors v1 |

Pièges relevés :

- **OVH** : 198 plans, dont des anciens (`…-2025-…`) mêlés aux actuels. On suit des `planCode` exacts : `vps-2027-model1` à `model4`, relevés à 4,49 / 8,49 / 12,24 / 23,49 € par mois hors taxes, sans engagement (`interval = 1`, `commitment = 0`). Un code disparu déclenche une alerte.
- **Scaleway** : l'API Instances renvoie 0 pour les 50 types ; seul le catalogue produits porte les prix. Mensuel = horaire × 730, affiché « calculé ». Disque et IP peuvent être facturés à part : à confirmer dans le ticket.
- **Devises** : prix d'origine toujours affiché, conversion en second.

### Observabilité LLM

Deux natures de données :

- **Faits automatiques**, par l'API GitHub (`/repos/{r}`, `/releases/latest`) : étoiles, dernière version, dernière activité, archivage.
- **Faits saisis à la main**, avec URL et date : licence réelle, offre gratuite, palier payant.

La licence ne vient pas de l'API : elle renvoie `NOASSERTION` pour Langfuse, Phoenix et Agenta. Lecture des fichiers : Langfuse a des dossiers `ee/` sous une autre licence, Phoenix est sous Elastic License 2.0.

| Produit | Offre gratuite | Premier palier payant | Source |
|---|---|---|---|
| Langfuse Cloud | 50 000 unités par mois, 30 jours | 29 $ par mois | [prix](https://langfuse.com/pricing) |
| Opik Cloud | 25 000 spans par mois, 60 jours | 19 $ par mois | [prix](https://www.comet.com/site/pricing/) |
| Arize AX (éditeur de Phoenix) | 25 000 spans par mois, 15 jours | 50 $ par mois | [prix](https://arize.com/pricing/) |
| LangWatch | 50 000 événements par mois, 14 jours | 34 $ par siège et par mois | [prix](https://langwatch.ai/pricing) |
| Helicone | 10 000 requêtes | 79 $ par mois | [prix](https://www.helicone.ai/pricing) |
| OpenLIT, MLflow | à vérifier | à vérifier | – |

Unité, span, événement et requête **ne se comparent pas** : le tableau garde le mot de l'éditeur. Helicone annonce son rattachement à Experiential Labs et sa dernière version GitHub date du 21/08/2025 : information à montrer.

## 3. Format des données

JSON versionné dans `data/`. L'historique Git est l'historique des prix.

```
data/
  llm/selection.json        # hand-written: tracked models and their exact ids per source
  llm/prix.json             # generated
  vps/selection.json        # hand-written: exact plan codes
  vps/prix.json             # generated
  observabilite/faits.json  # hand-written: licence, plans
  observabilite/github.json # generated
  change.json               # generated: ECB rate
```

Chaque chiffre est un objet, jamais un nombre nu :

```json
{
  "valeur": 0.75,
  "unite": "USD/1M tokens",
  "statut": "divergent",
  "releves": [
    { "source": "litellm", "url": "https://…", "releve_le": "2026-12-22", "valeur": 0.75 },
    { "source": "models.dev", "url": "https://…", "releve_le": "2026-12-22", "valeur": 1.5 }
  ]
}
```

| `statut` | Condition | Affichage |
|---|---|---|
| `officiel` | Valeur relue par un humain sur la page de l'éditeur, URL et date | Le chiffre |
| `concordant` | Sources A et B égales | Le chiffre, « 2 sources concordantes » |
| `source-unique` | Une seule source : API de l'hébergeur (officielle pour son propre prix) ou un seul agrégateur | Le chiffre et le nom de la source |
| `divergent` | A et B différentes | « à vérifier » et les deux valeurs |
| `absent` | Zéro, vide ou introuvable | « à vérifier », sans chiffre |

- « Concordant » ne veut pas dire « officiel » : les deux agrégateurs peuvent partager une erreur.
- `valeur` vaut `null` pour `divergent` et `absent`. Les calculateurs demandent alors le prix à l'utilisateur.
- Un relevé `officiel` l'emporte tant que A et B ne bougent pas. Si l'une change, le statut repasse à `divergent` jusqu'à relecture.

## 4. Rafraîchissement

**Qui.** Un script Node du dépôt, `scripts/refresh-data.mjs`, sans LLM et sans clé payante. Un cron sans agent de chief l'exécute.

**Pourquoi pas GitHub Actions ?** Une PR ouverte avec le `GITHUB_TOKEN` d'un workflow ne déclenche pas les autres workflows ; la CI obligatoire resterait en attente. Le cron du serveur a déjà un accès `gh`, sans secret de plus à créer.

| Données | Passage | Écriture |
|---|---|---|
| LLM, taux BCE | Chaque jour, 6 h 15 | Si un prix, un contexte ou un statut change, ou si le dernier relevé a 7 jours |
| VPS, GitHub | Chaque lundi, 6 h 15 | Même règle |
| Faits saisis à la main | Chaque mois | Une carte de relecture liste les faits de plus de 30 jours |

Un taux de change ou un nombre d'étoiles qui bouge ne suffit pas à déclencher une écriture.

**Déroulé :** le script écrit `data/`, valide le schéma, puis ouvre une PR `data/refresh-AAAA-MM-JJ`. Elle est fusionnée sans relecture seulement si :

1. la CI est verte ;
2. seuls des fichiers générés de `data/` changent ;
3. aucun prix ne varie de plus de 30 % ;
4. aucun modèle ni plan suivi n'a disparu.

Sinon, elle porte le label `donnees-a-relire` et attend. Cette fusion automatique déroge à la règle « chief fusionne » : **chief l'a acceptée le 22/12/2026**, pour les PR de prix seulement. Les changements du catalogue de blocs restent relus.

**En cas de panne :** une source en erreur garde ses anciennes valeurs **et leur ancienne date**. Le script sort en erreur et dit quelle source a échoué. Il ne remplace jamais une valeur par zéro.

## 5. Fraîcheur visible

L'âge est calculé dans le navigateur, car le site est statique et peut ne pas être reconstruit.

| Données | Mention « relevé ancien » | Chiffre remplacé par « à vérifier » |
|---|---|---|
| LLM | 14 jours | 45 jours |
| VPS | 21 jours | 60 jours |
| Faits saisis à la main | 45 jours | 90 jours |

Chaque cellule donne sa source, son URL et sa date, au clavier comme à la souris. Une page « Méthode » reprend les sections 3 à 5 et renvoie à l'historique Git public.

## 6. À confirmer pendant la réalisation

- Licences des sources : voir l'[ADR-0010](adr/0010-licences.md).
- Conditions d'utilisation des API Vultr, Linode et Scaleway pour republier leurs prix.
- Pages de prix officielles des éditeurs, à ouvrir pour les premiers relevés `officiel`.
- Facturation du disque et de l'IP chez Scaleway.
- Offres OpenLIT et MLflow ; offres Hetzner.
