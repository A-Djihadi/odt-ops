# Relais : lot 2, version 2

| Correction | Fait | Où et comment le voir |
|---|---|---|
| 1. Dépliant | Oui | `lot2.css`, `details.faq` : filet, signe à droite, sans triangle, y compris dans les réglages. |
| 2. Largeur | Oui | `article` occupe la colonne. Seule la réponse est limitée à `--article`. |
| 3. Page ou référence | Oui | [Planche séparée](relais/etats-lot2.html). Les FAQ, lectures textuelles et l’extrait en erreur restent dans les outils. |
| 4. Rature | Oui | [Comparateur](relais/comparateur.html), trois vues et planche : signe et numéro hors de `del` et `ins`. |
| 5. Dépendances | Oui | [Infra](relais/infra.html), `api` : `ul.deps` sous les pods, jamais sous le Secret. Une branche par référence. |
| 6. Applications | Oui | `.routes > section` : titre et filet par application, même à 390 px. |
| 7. Cas du graphe | Oui | [Infra de référence](relais/etats-lot2.html#infra) : trois dépendances dont une absente, deux entrées, pods ou Service seuls, ressource isolée, compteur des ServiceAccounts. |
| 8. Deux validateurs | Oui | [YAML](relais/validateur-yaml.html) et [Kubernetes](relais/validateur-kubernetes.html), liens réciproques. Une erreur et une ressource Widget non vérifiée. CRD sur la planche. |
| 9. Ports | Oui | [Manifest](relais/manifest.html), Application : « Port du conteneur », « Port du Service ». |
| 10. Retour du code | Oui | Changer la demande de CPU, les bornes ou la cible du HPA. Le `pre` défile seul, ligne sur fond `tint` avec filet. Vider la demande : refus `danger`. |
| 11. États | Oui | Planche : [fichiers et documents](relais/etats-lot2.html#diff), [options et erreurs](relais/etats-lot2.html#gen), [réseaux, namespaces et vide](relais/etats-lot2.html#infra), [réception, alertes et succès](relais/etats-lot2.html#tests), [index filtré et trois articles de référence](relais/etats-lot2.html#guides). |
| 12. Relecture | Oui | [Guide](relais/guide.html), version et masque de date. Aucune date de relecture inventée. |
| 13. Publication | Oui | [Index](relais/guides.html) complet et variante à un guide sur la planche. Sources dans les articles, lien direct vers `ingress` depuis l’infra. Règle de build ci-dessous. |
| 14. Cibles | Oui | [Accueil](relais/accueil-lot2.html), vedette et ligne Automatisation : « GitHub, GitLab, Azure, Jenkins ». |

## Lecture et intégration

Ouvrir l’accueil en local. Les liens commençant par `/` désignent des routes du site cible. Les sources k3d sont des liens, aucune ressource distante au chargement. Les huit pages et la planche sont des maquettes. Les calculs, fichiers, exports, transferts et validations ne sont pas les moteurs de production. `lot2.js`, `.forced-focus`, `.forced-hover` et la planche ne vont pas dans `src/`.

- Générer `tokens.css` avec `python3 design/tokens.py`, puis charger `lot2.css`. Les deux thèmes partagent les mêmes dimensions. `viewport`, `short-editor`, `split-editor` portent la hauteur d’écran et les deux réductions mobiles, `half` le milieu des branches. Aucun changement de palette ni de fonte.
- Au-dessus de 1120 px, `manifest-grid` garde schéma et code à 16 px du haut pendant le défilement. `preview-height` laisse le statut visible. `source-grid` réserve deux tiers du visualiseur au graphe, `route-grid` trois colonnes. De 801 à 1120, le code et le graphe passent sous les saisies. Jusqu’à 800, une colonne et trois volets pour le manifest. Sous 381, bouton de copie sous la commande. `command-grid` réserve la largeur de l’action, `change-grid` celle de la flèche. Retour visuel sans troncature ni modification de la copie.
- Tab suit le DOM. Entrée ou Espace ouvre un résumé. Cibles de 44 px, focus de 3 px décalé de 2 px. Survol souligné, sélection avec filet bas et `aria-pressed`. En dépôt, `drop-edge` devient plein sur `tint`. Bouton inactif : `disabled`, contour discontinu. Relier les erreurs par `aria-describedby` et `aria-invalid`. Annoncer le statut, pas le code entier. Copie : « Copié » pendant deux secondes, sinon sélection manuelle.
- Comparer par `(apiVersion, kind, namespace, name)`. Refuser les doublons. Garder le type des scalaires et l’ordre des listes. Vérifier 1 Mo par entrée avant lecture. Dépôt et bouton équivalents, sans envoi réseau.
- Infra : `env`, `envFrom` et `volumes` partent des pods. Les pods représentent le modèle du Deployment. La ConfigMap absente ne compte pas dans les 12 ressources. Résoudre port nommé, labels et `matchExpressions` dans le namespace. Retirer les valeurs des Secrets avant le graphe, y compris pour les exports. La planche montre des cas distincts, pas une reproduction complète de la fixture.
- Manifest : exemple initial identique à [la référence](../docs/references/application.k8s.yaml) après lecture YAML. CPU et HPA sont interactifs pour montrer le défilement. En intégration, appliquer le même repère à tout changement, sans déplacer page ni focus. Désactiver une option retire ses champs et ses références. Sous HPA, omettre `replicas`. Ne demander que le nom du Secret. « Ouvrir dans… » transmet une fois, vide `sessionStorage` dès lecture puis lance l’analyse.
- Validation : lignes et colonnes à partir de 1 sur le fichier entier. Pointer le premier caractère non blanc pour l’indentation. Charger localement les schémas des trois mineures retenues à la demande. Ne jamais compter une ressource non couverte comme correcte.
- Guides : les mentions de test et `JJ/MM/AAAA` sont des **gabarits**, pas une preuve de test ou de relecture. Le build exige commandes vérifiées en CI et date réelle de relecture par Djihadi (A6). Sans elles, exclure page, index, accueil, sitemap et `llms.txt`. Calculer le lien et le nombre sur les seuls guides publiés, masquer la section à zéro. Utiliser le manifest du générateur pour `ingress`. Même principe de registre pour les cibles du pipeline.

## Contrôle reproductible

`uv run --with playwright --with pillow --with pyyaml python design/check.py` avec Chromium et WebKit installés. `CAPTURE_LEGACY=1` régénère aussi les anciennes captures du lot 1. [PNG WebKit](captures/lot2/) : 390 × 844 et 1440 × 900 CSS, facteur 2, clair et sombre, premier écran et suffixe `-complet` pour la page entière. Largeurs complémentaires 360 et 810. Les tests de maquette ne remplacent ni VoiceOver sur iPhone ni la CI des tickets applicatifs.
