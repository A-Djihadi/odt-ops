Un manifest Kubernetes décrit tes ressources en YAML : Deployment, Service, Ingress. Choisis ta version de Kubernetes, colle ton manifest, et chaque ressource est vérifiée avec le schéma officiel de cette version. Tu vois les champs inconnus, les champs requis manquants et les valeurs du mauvais type, avec la ligne, la colonne et le chemin. Le validateur couvre tous les types de l'API Kubernetes de la version choisie. Une ressource personnalisée (CRD) ou une apiVersion retirée est comptée à part, comme non vérifiée. Tout se passe dans ton navigateur : ton manifest n'est ni envoyé ni enregistré. La limite est de 300 documents et 1 Mo.

## FAQ

### Est-ce que mon manifest va fonctionner ?
Le schéma vérifie les champs, pas ton cluster. Vérifie aussi les liens entre les ressources : sélecteurs, ports et noms de ConfigMap.

### Pourquoi une ressource est « non vérifiée » ?
Le validateur connaît les types de Kubernetes, pas ceux d'une CRD. Une ressource personnalisée, un type inconnu ou une apiVersion retirée ne sont pas vérifiés. Ils ne sont jamais comptés comme corrects.

### Pourquoi yes ou true sont refusés dans env ?
Kubernetes lit le YAML en version 1.1 : yes, on et true deviennent des booléens. Une variable d'environnement attend un texte. Mets la valeur entre guillemets.

### Quelle différence avec le validateur YAML ?
Le validateur YAML vérifie la syntaxe de n'importe quel fichier. Celui-ci vérifie en plus chaque champ avec le schéma de Kubernetes.

### Les valeurs de mes Secrets apparaissent-elles ?
Non. Le rapport cite des chemins et des noms de champs, jamais une valeur. L'extrait de ligne est masqué quand l'erreur est dans un Secret.

### D'où viennent les schémas ?
Des schémas JSON de yannh/kubernetes-json-schema, tirés de l'OpenAPI de Kubernetes, ceux qu'utilise kubeconform. Ils sont servis par ce site et chargés seulement pour la version choisie.

## Sources

- [Référence de l'API Kubernetes](https://kubernetes.io/docs/reference/kubernetes-api/)
- [Guide des API retirées](https://kubernetes.io/docs/reference/using-api/deprecation-guide/)
- [kubernetes-json-schema](https://github.com/yannh/kubernetes-json-schema)
- [kubeconform](https://github.com/yannh/kubeconform)
