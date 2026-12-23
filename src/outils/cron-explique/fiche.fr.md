Une expression cron indique quand lancer une tâche. Par exemple, « 30 8 * * 1-5 » veut dire « du lundi au vendredi à 8 h 30 ». Ici, tu peux lire les cinq champs du cron Unix en français et voir les cinq prochaines exécutions dans le fuseau choisi.

## FAQ

### Que veut dire « * » ?
« * » veut dire « toutes les valeurs ». À la place du mois, ça veut dire « tous les mois ».

### Comment programmer le lundi et le 1er du mois ?
Avec « 30 8 1 * 1 », la tâche démarre à 8 h 30 tous les lundis et tous les 1ers du mois. Si le 1er tombe un lundi, elle ne démarre qu’une fois.

### Je peux utiliser le format Quartz ?
Non. Ici, cron attend cinq champs, sans secondes ni année. Il ne reconnaît pas les opérateurs « ? », « L », « W » et « # ».

## Sources

- [crontab(5) (consultation et relecture de l’exemple : 22 décembre 2026)](https://man7.org/linux/man-pages/man5/crontab.5.html)
