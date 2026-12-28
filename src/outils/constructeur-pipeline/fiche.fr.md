Un constructeur de pipeline CI/CD transforme tes choix en fichier YAML ou en Jenkinsfile. Tu peux par exemple ajouter un contrôle de sécurité avant la compilation. Le schéma et le code se mettent à jour ensemble. Le constructeur ne lance aucun job et ne demande aucun secret.

## FAQ

### Si je passe de GitHub Actions à GitLab CI, Azure Pipelines ou Jenkins, est-ce que je garde mes modifications ?
Non. Copie ou télécharge ton code avant de changer de plateforme. L'autre page repart du même exemple Node.js, avec une syntaxe différente pour le cache, les matrices de versions et les approbations.

### Est-ce que le constructeur lance les contrôles de sécurité ?
Non. Les contrôles s'exécutent quand tu lances le pipeline sur ta plateforme. Seule la syntaxe des exemples de référence a été vérifiée.

### Je peux importer mon fichier YAML ?
Non. Tu pars de l'exemple Node.js. Les blocs ne couvrent pas toutes les options d'un fichier YAML existant.

### Comment garder mon travail ?
Copie ou télécharge le code avant de recharger la page. Le constructeur ne sauvegarde pas tes modifications.

### [jenkins, jenkins-shared-library] Pourquoi le fichier de la shared library porte un nom en camelCase ?
Groovy lit un tiret comme une soustraction : `my-shared-library()` serait refusé. Le fichier `vars/` et l'appel portent donc un identifiant camelCase (`mySharedLibrary()`), tandis que le nom de la bibliothèque dans `@Library('my-shared-library@…')` garde ses tirets.

## Sources

- [Syntaxe GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax)
- [Syntaxe GitLab CI](https://docs.gitlab.com/ci/yaml/)
- [Environnements GitHub Actions](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)
- [Schéma YAML Azure Pipelines](https://learn.microsoft.com/en-us/azure/devops/pipelines/yaml-schema/)
- [Tâche UseNode@1](https://learn.microsoft.com/en-us/azure/devops/pipelines/tasks/reference/use-node-v1?view=azure-pipelines)
- [Tâche UsePythonVersion@0](https://learn.microsoft.com/en-us/azure/devops/pipelines/tasks/reference/use-python-version-v0?view=azure-pipelines)
- [Tâche JavaToolInstaller@1](https://learn.microsoft.com/en-us/azure/devops/pipelines/tasks/reference/java-tool-installer-v1?view=azure-pipelines)
- [Syntaxe des pipelines Jenkins](https://www.jenkins.io/doc/book/pipeline/syntax/)
- [Bibliothèques partagées Jenkins](https://www.jenkins.io/doc/book/pipeline/shared-libraries/)
- Consultation : 26 décembre 2026.
