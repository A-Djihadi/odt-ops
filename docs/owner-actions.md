# Actions de Djihadi

Seulement ce que toi seul peux décider ou faire. Aucune ne bloque les tickets 1, 3, 4, 5, 6 et 7. Les numéros A1 et A2, réglés, ne sont pas réutilisés.

## Décidé le 22/12/2026
- Nom : **ODT Ops** (Ohdjitools Ops).
- Adresse : `tools.ohdji.dev`. Aucun domaine à acheter.
- Dépôt GitHub **public**.
- Mentions légales à ton nom, avec ton e-mail comme contact direct et sans numéro de téléphone.
- Licences : **Apache-2.0** pour le code, **CC-BY-4.0** pour le contenu ([ADR-0010](adr/0010-licences.md)).

## À faire avant la mise en ligne (ticket 8)

### A3. Créer le dépôt public
- [ ] Donner ton accord à chief pour créer `ohdji-tools` en public, après un dernier contrôle des secrets.

Ton adresse Gmail est dans le premier commit : elle sera visible, comme dans les mentions légales.

### A4. Autoriser le dépôt dans Dokploy
- [ ] Dans GitHub, ajouter le dépôt aux accès de l'application GitHub reliée à Dokploy.
- [ ] Dans Dokploy, créer l'application : branche `main`, type Dockerfile, port 8080, domaine `tools.ohdji.dev`, HTTPS Let's Encrypt.

Si chief a déjà un accès à Dokploy, seule la première case te revient.

## À faire après la mise en ligne

### A5. Ouvrir la Search Console
- [ ] Ajouter `tools.ohdji.dev` avec ton compte Google et envoyer `sitemap.xml`.

Si `ohdji.dev` y est déjà validé comme domaine, le sous-domaine est couvert : il reste le sitemap.

### A6. Relire chaque guide k3d
- [ ] Lancer les commandes toi-même avant publication (ticket 15).

## Rien à faire
- **DNS** : le joker `*.ohdji.dev` pointe déjà vers 217.182.171.41.
- **Clés d'API** : aucune en v1.
