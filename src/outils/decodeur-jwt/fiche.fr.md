Un jeton JWT (JSON Web Token) transporte des informations en trois parties séparées par des points : un en-tête, un contenu et une signature, tous encodés en base64url. Cet outil décode les deux premières parties pour que tu puisses les lire dans ton navigateur. La signature n'est jamais vérifiée ici : le contenu peut donc avoir été modifié.

## FAQ

### Pourquoi la signature n'est-elle pas vérifiée ?
Vérifier la signature demande la clé secrète ou publique, qui ne doit jamais quitter le serveur. Ce décodeur lit seulement ce qui est déjà public dans le jeton.

### Que veut dire « alg : none » ?
L'en-tête annonce qu'aucun algorithme n'a été utilisé : le jeton n'est pas signé. Un serveur correctement configuré refuse ce type de jeton.

### Comment savoir si le jeton est expiré ?
Le champ « exp » contient la date d'expiration en secondes. L'outil la compare à l'horloge du navigateur et signale un jeton expiré, ou l'absence de ce champ.

## Sources

- [RFC 7519 — JSON Web Token](https://datatracker.ietf.org/doc/html/rfc7519) — consulté le 22 décembre 2026.
- [RFC 7515 — JSON Web Signature](https://datatracker.ietf.org/doc/html/rfc7515) — consulté le 22 décembre 2026.
