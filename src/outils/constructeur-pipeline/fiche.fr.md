Un constructeur de pipeline CI/CD transforme tes choix en fichier YAML. Tu peux par exemple ajouter un contrôle de sécurité avant la compilation. Le schéma et le code se mettent à jour ensemble. Le constructeur ne lance aucun job et ne demande aucun secret.

## FAQ

### Si je passe de GitHub Actions à GitLab CI ou l’inverse, est-ce que je garde mes modifications ?
Non. Copie ou télécharge ton YAML avant de changer de plateforme. L’autre page repart du même exemple Node.js, avec une syntaxe différente pour le cache, les matrices de versions et les approbations.

### Est-ce que le constructeur lance les contrôles de sécurité ?
Non. Les contrôles s’exécutent quand tu lances le pipeline sur ta plateforme. Seule la syntaxe des exemples de référence a été vérifiée.

### Je peux importer mon fichier YAML ?
Non. Tu pars de l’exemple Node.js. Les blocs ne couvrent pas toutes les options d’un fichier YAML existant.

### Comment garder mon travail ?
Copie ou télécharge le YAML avant de recharger la page. Le constructeur ne sauvegarde pas tes modifications.

## Sources

- [Syntaxe GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax)
- [Syntaxe GitLab CI](https://docs.gitlab.com/ci/yaml/)
- [Environnements GitHub Actions](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)
- Consultation : 22 décembre 2026.
