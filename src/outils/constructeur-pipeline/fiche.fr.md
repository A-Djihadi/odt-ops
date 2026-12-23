Un constructeur de pipeline CI/CD assemble des étapes, des jobs et des blocs pour produire un fichier d'intégration continue prêt à coller dans ton dépôt, sans rien exécuter. Chaque bloc correspond à une brique réelle — préparation, cache, lint, tests, contrôles de sécurité, build, image Docker, approbation, déploiement — et le code est régénéré à chaque changement depuis le même modèle. Aucun secret n'est demandé ni conservé.

## FAQ

### Pourquoi le code change-t-il quand je change de techno ?
Le modèle reste identique : seuls le générateur et ses règles changent. Chaque techno a sa façon d'exprimer le cache, la matrice de versions ou l'approbation. Le schéma, lui, ne bouge pas.

### Les contrôles de sécurité sont-ils exécutés ici ?
Non. L'outil génère seulement le code qui les exécutera chez toi. Les snippets de référence ont été passés dans les validateurs de chaque techno, mais aucun pipeline n'a été lancé.

### Puis-je importer mon pipeline existant ?
Non, pas en v1. Revenir du code aux blocs perdrait tout ce que le modèle ne connaît pas. Le schéma peut toutefois être lu à partir d'un fichier dans d'autres outils du site.

### Que deviennent mes saisies ?
Elles disparaissent au rechargement : tout se passe dans ton navigateur, sans compte ni stockage.

## Sources

- [Syntaxe GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax) — consulté le 22 décembre 2026.
- [Syntaxe GitLab CI](https://docs.gitlab.com/ci/yaml/) — consulté le 22 décembre 2026.
- [Environnements GitHub Actions](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) — consulté le 22 décembre 2026.
