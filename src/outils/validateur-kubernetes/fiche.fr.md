Un manifest Kubernetes décrit tes ressources en YAML. Choisis ta version, colle ton manifest : chaque ressource est vérifiée avec le schéma de cette version. Tu vois les champs inconnus, manquants ou du mauvais type, avec la ligne, la colonne et le chemin. Une ressource personnalisée (CRD) est comptée à part. Rien ne quitte ton navigateur.

## FAQ

### Est-ce que mon manifest va fonctionner ?
Le schéma vérifie les champs, pas ton cluster. Vérifie aussi les liens entre les ressources : sélecteurs, ports et noms de ConfigMap.

### Pourquoi une ressource est « non vérifiée » ?
Le validateur connaît tous les types de l'API Kubernetes de la version choisie, pas ceux d'une CRD. Une ressource personnalisée, un type inconnu ou une apiVersion retirée ne sont pas vérifiés. Ils ne sont jamais comptés comme corrects.

### Pourquoi yes ou true sont refusés dans env ?
Kubernetes lit le YAML en version 1.1 : yes, on et true deviennent des booléens. Une variable d'environnement attend un texte. Mets la valeur entre guillemets.

### Quelle différence avec le validateur YAML ?
Le validateur YAML vérifie la syntaxe de n'importe quel fichier. Celui-ci vérifie en plus chaque champ avec le schéma de Kubernetes, celui qu'utilise kubeconform. La limite est de 300 documents et 1 Mo.

### Les valeurs de mes Secrets apparaissent-elles ?
Non. Le rapport cite des chemins et des noms de champs, jamais une valeur. L'extrait de ligne est masqué quand l'erreur est dans un Secret.

## Sources

- [Référence de l'API Kubernetes](https://kubernetes.io/docs/reference/kubernetes-api/)
- [Guide des API retirées](https://kubernetes.io/docs/reference/using-api/deprecation-guide/)
- [kubernetes-json-schema](https://github.com/yannh/kubernetes-json-schema)
- [kubeconform](https://github.com/yannh/kubeconform)
