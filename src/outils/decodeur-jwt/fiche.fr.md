Un JWT (JSON Web Token) signé se reconnaît à ses trois parties en base64url, séparées par des points : l’en-tête, le contenu et la signature. Le décodeur affiche les deux premières dans ton navigateur. Il ne vérifie pas la signature. Le contenu a donc pu être modifié.

## FAQ

### Pourquoi le décodeur ne vérifie pas la signature ?
Selon l’algorithme, il faut une clé publique de confiance ou un secret partagé. Ce décodeur ne demande ni l’un ni l’autre. Ne colle jamais de clé secrète ici.

### Que veut dire « alg: none » ?
Le jeton n’est pas signé. Si ton serveur attend une signature, il doit le refuser.

### Comment savoir si mon jeton a expiré ?
Le champ « exp » donne la date d’expiration en secondes depuis le 1er janvier 1970 à minuit UTC. Le décodeur la compare à l’heure de ton navigateur. Il te prévient si la date est passée ou si « exp » manque ou n’est pas un nombre.

## Sources

- [RFC 7519 : JSON Web Token](https://datatracker.ietf.org/doc/html/rfc7519)
- [RFC 7515 : JSON Web Signature](https://datatracker.ietf.org/doc/html/rfc7515)
- Consultation : 22 décembre 2026.
