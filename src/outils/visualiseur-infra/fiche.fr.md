Le visualiseur d'infra dessine ce que tu as collé : un manifest Kubernetes ou un fichier Compose, reconnu tout seul. Pour Kubernetes, il suit chaque Ingress jusqu'à son Service, puis chaque Service jusqu'aux pods qu'il sélectionne, avec les ports. Sous les pods, il liste les ConfigMaps, Secrets et PVC qu'ils utilisent. Un lien vers une ressource absente est marqué « absent ». Tout se passe dans ton navigateur. Limites : 1 Mo et 300 ressources ; Helm et Kustomize ne sont pas rendus, génère le YAML avant de le coller.

## FAQ

### Comment un Service trouve-t-il ses pods ?
Tous les labels du sélecteur du Service doivent se retrouver sur les pods, dans le même namespace. Un seul label en moins, et le Service n'a aucun pod. Un namespace absent vaut `default`. Le sélecteur d'un Deployment peut aussi porter des `matchExpressions` : elles déterminent les pods qu'il gère.

### Qu'est-ce qu'un port nommé ?
Un Service peut viser `targetPort: http` au lieu d'un numéro. Le nom renvoie au port `http` déclaré par un conteneur des pods. Le schéma affiche le numéro trouvé, par exemple `http : 8080`. Si aucun conteneur ne déclare ce nom, le lien est cassé.

### Quand un lien est-il cassé ?
Quand un Ingress vise un Service absent, quand un Service ne trouve aucun pod, ou quand les pods utilisent une ConfigMap, un Secret ou un PVC absents de leur namespace. Une référence marquée `optional: true` reste affichée comme absente, sans être cassée : les pods démarrent sans elle.

### Que deviennent les valeurs de mes Secrets ?
Elles sont retirées avant de dessiner quoi que ce soit : `data`, `stringData` et l'annotation `kubectl.kubernetes.io/last-applied-configuration`, y compris dans une `List` ou une `SecretList`. Pour Compose, les variables `environment` sont retirées de la même façon. Le schéma, la lecture texte et les exports ne montrent que des noms.

### Que lit le visualiseur dans un fichier Compose ?
Les services, leurs ports publiés, `depends_on` en liste ou en objet, les réseaux et les volumes. Un volume nommé ou un réseau doit être déclaré en bas du fichier, sinon le lien est cassé. Un dossier monté depuis ta machine apparaît tel quel. Une source faite d'une seule variable, comme `${VOL}`, peut être un volume ou un dossier : cela dépend de la variable. Un service avec `network_mode` n'est pas compté sur le réseau `default`. Les clés `secrets`, `configs`, `links` et `volumes_from` ne sont pas dessinées : une ligne d'information les nomme, avec leurs services.

### Pourquoi certaines ressources ne sont-elles pas dessinées ?
Le schéma montre le chemin du trafic et les dépendances des pods. Les ServiceAccounts, les rôles, les ressources personnalisées et les autres types sont comptés et nommés sous le schéma, sans être cachés.

## Sources

- [Kubernetes : Service](https://kubernetes.io/docs/concepts/services-networking/service/)
- [Kubernetes : labels et sélecteurs](https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/)
- [Kubernetes : Ingress](https://kubernetes.io/docs/concepts/services-networking/ingress/)
- [Compose : référence des services](https://docs.docker.com/reference/compose-file/services/)
