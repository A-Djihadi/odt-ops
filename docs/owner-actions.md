# Actions de Djihadi

Seulement ce que toi seul peux décider ou faire. Rien ne bloque les tickets 1 à 6.

## À faire avant la mise en ligne (ticket 7)

### A1. Choisir le nom
- [ ] **Ops en clair** (recommandé), Boîte à Ops, ou Ohdji Tools.

Aucun achat nécessaire : la v1 sort sur `tools.ohdji.dev`. Si tu veux réserver le nom, `opsenclair.dev` et `opsenclair.fr` étaient absents des registres le 22/12/2026 ; vérifie le prix chez ton registrar.

### A2. Dire si le dépôt GitHub est public
- [ ] **Public** (recommandé) ou privé.

Public : il sert de vitrine, l'historique des prix est consultable et les protections de branche sont gratuites. Privé : ces protections ne sont pas disponibles sur ton offre GitHub actuelle.

### A3. Choisir ce qu'affichent les mentions légales
- [ ] Ton nom, ou un affichage anonyme si ta situation le permet.

La règle dépend du caractère professionnel ou non du site, et ce site sert aussi ta recherche d'emploi. À vérifier sur service-public.fr avant de choisir.

### A4. Autoriser le dépôt dans Dokploy
- [ ] Dans GitHub, ajouter le dépôt aux accès de l'application GitHub reliée à Dokploy.
- [ ] Dans Dokploy, créer l'application : branche `main`, type Dockerfile, port 8080, domaine `tools.ohdji.dev`, HTTPS Let's Encrypt.

Si chief a déjà un accès à Dokploy, seule la première case te revient.

## À faire après la mise en ligne

### A5. Ouvrir la Search Console
- [ ] Ajouter `tools.ohdji.dev` avec ton compte Google et envoyer `sitemap.xml`.

Si `ohdji.dev` y est déjà validé comme domaine, le sous-domaine est couvert : il reste le sitemap.

## Rien à faire
- **DNS** : le joker `*.ohdji.dev` pointe déjà vers 217.182.171.41.
- **Clés d'API** : aucune en v1.
