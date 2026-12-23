Une expression cron indique quand lancer une tâche. Ses cinq champs fixent la minute, l'heure, le jour du mois, le mois et le jour de la semaine. Saisis une expression Unix pour lire son sens en français et vérifier les cinq prochaines exécutions dans ton fuseau horaire.

## FAQ

### Que signifie l'astérisque ?
L'astérisque accepte toutes les valeurs du champ. Dans « 30 8 * * 1-5 », le champ des mois est « * » : tous les mois sont inclus.

### Et si je précise aussi le jour du mois ?
Avec le cron Unix de référence, l'un ou l'autre suffit : « 30 8 1 * 1 » vise chaque lundi et chaque premier du mois, sans exiger que les deux coïncident.

### Les expressions Quartz sont-elles acceptées ?
Non. Utilise cinq champs, sans les secondes. Une expression à six champs, ou avec « ? », « L », « W » ou « # », est refusée avec un message clair.

## Sources

- [crontab(5)](https://man7.org/linux/man-pages/man5/crontab.5.html) — consulté le 22 décembre 2026.
- Exemple relu le 22 décembre 2026.
