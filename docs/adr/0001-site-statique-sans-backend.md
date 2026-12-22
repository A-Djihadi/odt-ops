# ADR-0001 : Site statique, sans backend

Statut : proposé, 22/12/2026

## Contexte
21 outils, un dashboard de données publiques, un hébergement à 0 € sur le Dokploy existant. `soitsu-blog` suit déjà ce modèle : Astro, image nginx, build par Dokploy.

## Décision
- **Astro et TypeScript strict**, sortie statique. Pas de framework d'interface : un rendu maison en TypeScript pour les formulaires, un autre pour les constructeurs ([ADR-0008](0008-constructeur-visuel.md)).
- **Aucun backend, aucune fonction serveur, aucun appel externe** depuis la page.
- Image multi-étapes : Node LTS pour construire, `nginx-unprivileged` pour servir (port 8080, non root). Bases épinglées par digest.
- Dokploy construit depuis `main`. Pas d'image GHCR en v1 : une seule cible et aucun job qui la consommerait.
- Politique de sécurité (CSP) :
  `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`

## Conséquences
- `connect-src 'self'` fait bloquer par le navigateur tout envoi par script vers un autre site : la promesse de confidentialité est vérifiable.
- Pas de `unsafe-eval` : Ajv génère du code, il est donc compilé au build en mode *standalone*. Pas de `unsafe-inline` : Astro doit sortir scripts et styles dans des fichiers.
- Pas de comptage exact des tokens Claude, qui demande l'API et une clé.
- Les gros fichiers (encodage de tokens, schémas Kubernetes) se chargent à la demande, depuis notre domaine.

## Écarté
- **Next.js, SvelteKit** : serveur ou hydratation inutiles ici.
- **Reprendre IT-Tools** : GPL-3.0, et le but est aussi de montrer un travail personnel.
- **Cloudflare ou GitHub Pages** : gratuits aussi, mais Dokploy existe déjà et sert la vitrine DevOps.

## À revoir si
Un outil retenu ne peut vraiment pas tourner dans le navigateur, ou si le trafic gêne les autres services du serveur.
