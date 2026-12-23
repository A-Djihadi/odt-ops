# Signalement d'une faille de sécurité

Merci de signaler toute faille de sécurité **en privé**.

## Comment signaler

1. **De préférence** : utilise le [signalement privé GitHub](https://github.com/A-Djihadi/odt-ops/security/advisories/new) (*Private vulnerability reporting*), s'il est activé sur le dépôt.
2. **Sinon** : écris à l'éditeur — `djihadi.ahamdy@gmail.com` (voir les [mentions légales](https://tools.ohdji.dev/mentions-legales/)). Chiffre si possible avec la clé publique du destinataire.

## Ce qu'on attend

- Une description du problème et son impact.
- Les étapes pour le reproduire, si possible.
- Une idée de correctif si tu en as une.

Nous répondons sous 5 jours ouvrés et publions un correctif avant de divulguer.

## Périmètre

Le site `tools.ohdji.dev` et son dépôt public `A-Djihadi/odt-ops`. Les outils s'exécutent dans ton navigateur : aucun secret n'est envoyé ni stocké. Voir [`docs/securite.md`](docs/securite.md) pour la posture complète et ses limites.

## Politique

- Pas de chasse aux failles sur le serveur d'hébergement (OVH, Traefik) : signale plutôt à l'éditeur.
- Le signalement est traité dans le respect du [RFPolicy](https://en.wikipedia.org/wiki/RFPolicy) (coordination raisonnable avant divulgation publique).

## Versions prises en charge

| Version | Support |
|---|---|
| `main` (la dernière publiée) | Oui |
| Anciennes versions | Non |
