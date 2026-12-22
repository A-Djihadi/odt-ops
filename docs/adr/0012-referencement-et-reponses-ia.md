# ADR-0012 : Référencement et réponses des moteurs IA

Statut : proposé, 22/12/2026. Complète l'[ADR-0004](0004-une-page-par-outil.md).

## Contexte
Aucun domaine ne sera acheté : le site vit sur `tools.ohdji.dev`. Djihadi veut compenser par un référencement solide, dans Google (SEO) et dans les réponses des moteurs IA (AEO).

Ce que disent les sources :
- Les résultats enrichis **FAQ** sont réservés aux sites publics et de santé reconnus ([Google, 2023](https://developers.google.com/search/blog/2023/08/howto-faq-changes)). Le même billet réduit ceux de HowTo.
- Google **n'utilise pas `llms.txt`** et ne demande aucun balisage spécial pour ses réponses IA ([doc](https://developers.google.com/search/docs/appearance/ai-features)).
- [`llms.txt`](https://llmstxt.org/) est une proposition. Aucun effet mesuré n'a été trouvé ni cherché ici.
- Le résultat enrichi d'application attend une note ou un avis. Nous n'en avons pas et n'en inventerons pas.

Le balisage aide donc à décrire la page, sans promettre un affichage particulier. Le levier principal reste une réponse claire, visible dans le HTML.

## Décision

### Gabarit unique, dérivé de la fiche
| Élément | Règle |
|---|---|
| `<title>` | Unique, 60 caractères au plus, terme cherché en premier |
| Description | Unique, 70 à 155 caractères |
| `h1` puis **définition** | 40 à 60 mots, juste sous le titre, compréhensible hors contexte |
| Résultat d'exemple | Présent dans le HTML, sans JavaScript |
| FAQ | 3 à 5 vraies questions, réponse d'abord, visibles à l'écran |
| Sources et date de relecture | Visibles |
| `canonical`, Open Graph, `lang="fr"` | Construits depuis `SITE_URL` |
| `hreflang` | Seulement quand une page anglaise existe (ADR-0003) |

### Données structurées
| Page | Types schema.org |
|---|---|
| Outil ou constructeur | `SoftwareApplication` (sous-type `WebApplication`), prix 0, `BreadcrumbList`, `FAQPage` |
| Guide | `HowTo` si la page a des étapes, sinon `TechArticle` ; `BreadcrumbList`, `FAQPage` |
| Dashboard | `Dataset` avec licence et date |
| Accueil | `WebSite`, `Person` (Djihadi Ahamdy) |

Le JSON-LD est généré depuis le contenu affiché : jamais une question qui n'est pas à l'écran, jamais de note. Essai fait : un bloc `application/ld+json` ne déclenche aucune violation de notre CSP.

### Fichiers servis
`sitemap.xml`, `robots.txt` ouvert à tous les robots, et `/llms.txt` : titre, résumé, liste des pages avec leur définition. Tous dérivés du registre, donc sans entretien.

### Cinq entrées pour le constructeur
`/outils/constructeur-pipeline/` et une page par techno (`github-actions`, `gitlab-ci`, `azure-pipelines`, `jenkins`, `jenkins-shared-library`). Chacune s'ouvre sur sa techno et a sa fiche, son exemple et sa FAQ relus. Une page sans texte propre n'est pas publiée.

### Seuils, vérifiés en CI
- Lighthouse 13.9.1, mobile : **SEO ≥ 95**, accessibilité ≥ 95, performance ≥ 90.
- Laboratoire : LCP ≤ 2,5 s et CLS ≤ 0,1. L'INP (≤ 200 ms) se mesure chez de vrais visiteurs : on teste à la place qu'un ajout de bloc s'affiche en moins de 200 ms.
- Données structurées : zéro erreur. Test local en CI, puis [validator.schema.org](https://validator.schema.org/) à la mise en ligne.

## Mesure
Search Console et journaux nginx par chemin (ADR-0005). Les visites venues d'une IA ne sont pas identifiables, puisque la page d'origine n'est pas journalisée. Suivi manuel : 10 questions types posées à trois moteurs IA, à la mise en ligne puis à 90 jours.

## Limite assumée
Aucun classement n'est promis. `tools.ohdji.dev` part sans notoriété connue ; les liens viendront des posts ohdji_dev et du dépôt public.
