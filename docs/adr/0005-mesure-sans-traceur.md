# ADR-0005 : Mesurer sans traceur

Statut : proposé, 22/12/2026

## Contexte
Le site promet que rien ne sort du navigateur. Un script de mesure affaiblirait cette promesse, même respectueux. Il faut pourtant savoir quels outils servent.

## Décision
- **Aucun script de mesure, aucun cookie**, donc aucun bandeau.
- Deux sources : la **Search Console** (requêtes, impressions, clics) et les **journaux nginx**, réduits à la date, au chemin sans paramètres, au code et à la taille. Ni IP, ni navigateur, ni page d'origine.
- Un compte par chemin suffit. On ne parle pas de « visiteurs », car les robots sont inclus.

## Conséquences
- On ne sait pas si un outil a réellement été utilisé, seulement que sa page a été vue.
- Traefik peut tenir ses propres journaux avec IP : à confirmer sur le serveur avant de publier la page « Confidentialité ».

## Écarté
- **Plausible ou Umami auto-hébergé** : un service et une base de plus, pour une question à laquelle les journaux répondent.
- **Google Analytics** : contraire à la promesse.

## À revoir si
Une décision concrète demande une donnée que ces deux sources n'ont pas.
