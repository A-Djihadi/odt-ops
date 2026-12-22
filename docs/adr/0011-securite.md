# ADR-0011 : Sécurité d'un dépôt public et d'outils qui reçoivent des secrets

Statut : proposé, 22/12/2026. Détail et preuves : [securite.md](../securite.md).

## Contexte
Les visiteurs colleront des tokens, des `.env` et des manifests avec des Secret. Le dépôt sera public. Exigence de Djihadi : « faut être sûr de la sécurité ».

## Décision
1. **Le navigateur est la frontière.** CSP sans aucune origine tierce et sans `unsafe-inline` ni `unsafe-eval`. Aucune exception aujourd'hui : dagre, sortablejs et `yaml` ont été essayés sous cette CSP.
2. **Rien n'est conservé.** Ni `localStorage`, ni cookie, ni URL. Seule exception : le bouton « Ouvrir dans… » passe un texte à un autre outil par `sessionStorage`, effacé dès la lecture.
3. **Un texte collé est une donnée, jamais du code.** Lecture dans le Web Worker, avec limites de taille, d'alias et de temps.
4. **Une bibliothèque qui viole la CSP est refusée**, on n'assouplit pas la CSP.
5. **La CI bloque** sur : secret trouvé, faille HIGH ou CRITICAL corrigeable, lockfile absent, action non épinglée, requête externe.
6. **CodeQL** pour l'analyse du code, gratuit sur un dépôt public et sans service de plus. Semgrep n'est pas ajouté en double.

## Conséquences
- Un outil qui a besoin d'un service externe sort du périmètre.
- Un rechargement de page perd la saisie : c'est voulu, et écrit sur la page.
- Les mises à jour Dependabot demandent une relecture régulière.

## Écarté
- **CSP dans une balise `meta`** : `frame-ancestors` n'y fonctionne pas.
- **Sauvegarde automatique du constructeur** : utile, mais un pipeline contient des noms internes. Télécharger le fichier suffit.
