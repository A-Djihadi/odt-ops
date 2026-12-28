Un comparateur de textes montre ce qui change entre deux versions : les lignes retirées, les lignes ajoutées et, dans une ligne, les mots modifiés. Pour le YAML et le JSON, la vue par chemin compare le sens et non la mise en forme : `spec.replicas` passe de 2 à 3, quel que soit l'ordre des clés. Tout se passe dans ton navigateur : tes textes ne sont ni envoyés ni enregistrés. La limite est de 300 Ko par texte ou par fichier, et de 100 Ko par côté pour la vue par chemin.

## FAQ

### Que compare la vue par chemin ?
En YAML et en JSON, l'ordre des clés ne compte pas. L'ordre des listes compte. Le nombre 1 et le texte « 1 » diffèrent, comme l'entier 1 et le nombre à virgule 1.0. Pour Kubernetes, les documents sont associés par version d'API, type, namespace et nom, pas par position.

### Pourquoi une liste réordonnée compte comme une différence ?
Dans une liste, la position a souvent un sens : l'ordre des conteneurs, des règles ou des arguments d'une commande. Le comparateur ne la trie donc jamais. Quand une liste garde les mêmes éléments dans un autre ordre, le résultat le dit.

### Comment lire le résultat sans les couleurs ?
Chaque valeur retirée porte le signe « − » et elle est barrée. Chaque valeur ajoutée porte le signe « + » et elle est soulignée. Le signe reste hors de la rature, pour ne pas se confondre avec elle.

### Pourquoi les fins de ligne sont-elles signalées à part ?
Windows termine les lignes par CRLF, Linux et macOS par LF. Sans ce signalement, chaque ligne paraîtrait modifiée. Le comparateur dit quelle fin de ligne utilise chaque côté et compare le reste du texte.

### Quels fichiers puis-je déposer ?
Du texte : YAML, JSON, configuration, journal ou code, en UTF-8. La taille est vérifiée avant toute lecture. Les fichiers Excel, Word, PDF et les autres binaires sont refusés avec un message. Le fichier est lu dans ton navigateur, sans envoi.

### Que se passe-t-il pour un Secret Kubernetes ?
Dans la vue par chemin, les valeurs de `data` et de `stringData` sont masquées, ainsi que l’annotation `kubectl.kubernetes.io/last-applied-configuration`, dans tout objet `kind: Secret`, y compris dans une `List`. Seules leurs clés apparaissent. Les vues par ligne et par mot montrent le texte que tu as collé.

## Sources

- [Spécification YAML 1.2.2](https://yaml.org/spec/1.2.2/)
- [RFC 8259 : le format JSON](https://www.rfc-editor.org/rfc/rfc8259)
- [Kubernetes : noms et identifiants des objets](https://kubernetes.io/docs/concepts/overview/working-with-objects/names/)
