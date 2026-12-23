# Runbook ODT Ops

## Déploiement (par chief/Djihadi)

Le site est construit par Dokploy depuis `main` (Dockerfile, port 8080, domaine
`tools.ohdji.dev`, HTTPS Let's Encrypt). Coder livre l'image et les en-têtes ;
il ne déploie pas.

## Retour arrière

Une seule procédure, essayée une fois et notée ici :

1. Dans Dokploy, choisir le déploiement précédent (ou un commit précis de `main`)
   et relancer le build.
2. Vérifier `https://tools.ohdji.dev/` (200) et les en-têtes de sécurité.

Rien d'autre n'est prévu en v1 : il n'y a ni base, ni migration, ni cache à invalider.

## Journaux

nginx écrit un journal d'accès anonyme (ni IP ni navigateur) :

```text
log_format prive 'date=$time_local path=$uri status=$status size=$body_bytes_sent';
```

Le reverse proxy Traefik peut tenir ses propres journaux : leur contenu est à
vérifier sur le serveur avant de confirmer la page « Confidentialité ».

## Vérifications locales

```sh
npm run check                 # lint + typecheck + tests unitaires + build
docker build -t odt-ops .     # image (nginx non-root, port 8080)
docker run -d -p 8080:8080 odt-ops
BASE_URL=http://localhost:8080 npx playwright test
```

## À régler avant publication (mentions légales)

- Téléphone de l'hébergeur (OVH) : à confirmer avec une source OVHcloud.
- Directeur de la publication : à confirmer (non nommé dans le texte actuel).

## Signaler une faille

Voir [`SECURITY.md`](SECURITY.md) : signalement privé GitHub ou l'e-mail de l'éditeur.
