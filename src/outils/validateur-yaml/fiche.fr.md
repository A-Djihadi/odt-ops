YAML structure des données avec des indentations et des tirets, là où JSON utilise des accolades. Colle ton YAML pour vérifier sa syntaxe, repérer les clés dupliquées et les pièges des booléens, puis copie le résultat en JSON. Tout se passe dans ton navigateur : ton texte n'est ni envoyé ni enregistré. La lecture tient dans le navigateur pour un fichier jusqu'à 100 Ko.

## FAQ

### Pourquoi mettre des guillemets autour de no ?
Les guillemets forcent la lecture comme texte, même avec un lecteur YAML 1.1. Sans guillemets, no devient un booléen.

### Que devient un fichier avec plusieurs documents YAML ?
Chaque document, séparé par une ligne « --- », est lu séparément. Le JSON devient une liste d'objets.

### Pourquoi l'erreur indique une ligne et une colonne ?
La ligne et la colonne pointent le premier caractère fautif. Pour une erreur d'indentation, la colonne vise le premier caractère non blanc de la ligne.

### Où sont traitées mes données ?
Tout se passe dans ton navigateur. Ton YAML n'est ni envoyé ni enregistré, et il n'est jamais exécuté.

## Sources

- [Spécification YAML 1.2.2](https://yaml.org/spec/1.2.2/)
- [Booléens YAML 1.1](https://yaml.org/type/bool.html)
