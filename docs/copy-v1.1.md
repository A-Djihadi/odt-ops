# ODT Ops : relecture v1.1

Base : `d2e895d`. Chemins depuis `src/`. Une ligne du tableau correspond à une décision éditoriale. Les occurrences identiques et les groupes de références se lisent ensemble. Les accolades représentent les valeurs du site, les accents graves délimitent du texte brut et « Retirer » est une consigne. Les citations gardent la ponctuation d’origine. Conserver les liens et les valeurs dynamiques.

Le registre de l’accueil et de `llms.txt` ne liste que les dossiers avec `outil.ts`. La recherche porte sur les titres. Les deux constructeurs passent par la navigation Pipeline, pas par ce filtre. Les noms d’outils, les blocs et champs de `catalogue.ts`, les identités légales et les licences restent tels quels. L’orthographe du prénom diffère entre éditeur et crédits (mentions, lignes 16 et 32) : à confirmer avec l’éditeur, sans correction automatique.

Pour l’ADR 0012, afficher chaque définition sous le titre, une seule fois. Reprendre les FAQ visibles dans le JSON-LD. Les résumés des outils servent aussi de descriptions. Pour les sources, `lib/fiche.ts:52-54` ne rend pas le suffixe après le lien. Mettre la date dans le libellé du dernier lien ou dans une puce texte distincte, sans suffixe hors lien. Ne pas transformer une date de consultation en date de relecture.

| Fichier source:ligne | Texte actuel | Texte proposé | Raison |
|---|---|---|---|
| layouts/Base.astro:53 | Dans ton navigateur · Sans compte | Retirer | L’accueil l’explique une fois. |
| layouts/Base.astro:63 | Les saisies disparaissent au rechargement. | Si tu recharges la page, tu perds tes modifications. | Conséquence concrète. Garder sur les outils et le constructeur seulement. |
| pages/index.astro:7 | Outils DevOps et IA · ODT Ops | Outils DevOps : cron, CIDR et JWT · ODT Ops | Pas de calculateur IA dans le registre. |
| pages/index.astro:9 | Outils gratuits de configuration, de calcul et d’automatisation qui fonctionnent dans ton navigateur, sans compte ni envoi de données. | Outils DevOps gratuits en français. Vérifie les horaires d’un cron, calcule une plage IPv4 ou lis un JWT sans l’envoyer au serveur. | Précise ce qu’on peut faire. |
| pages/index.astro:17 | Outils DevOps et IA | Outils DevOps | Même périmètre que le titre. |
| pages/index.astro:18 | Vérifie une configuration, explique un cron ou estime le coût d'un agent. | Tu peux utiliser ces outils sans compte. Tes saisies restent dans ton navigateur. | Remplace une fonction absente par une information utile avant de coller des données. |
| pages/index.astro:20 | Cron, YAML, coût d'un appel… | Cron, CIDR, JWT | Les trois recherches donnent un résultat. |
| pages/llms.txt.ts:15 | Boîte à outils DevOps, IA et automatisation, gratuite et en français. Tout se passe dans le navigateur : rien n’est envoyé. | ODT Ops propose des outils DevOps gratuits en français. Le navigateur traite les saisies sans les envoyer au serveur. | Distingue les saisies des requêtes de page. Garder le préfixe de citation et les définitions du registre. |
| pages/404.astro:9 | Cette adresse n'existe pas. Reviens à l'accueil pour retrouver les outils. | Retirer | Le titre donne déjà l’erreur et le bouton la sortie. |
| pages/404.astro:10 | Retour à l'accueil | Voir les outils | Précise la destination, même pour une première visite. |
| pages/outils/[slug].astro:102 | À découvrir : | Autres outils : | Pas d’accroche publicitaire. |
| outils/cron-explique/outil.ts:10 | Traduis une expression cron Unix en français et vérifie les cinq prochaines exécutions dans ton fuseau horaire. | À quelle heure tourne ton cron Unix ? Lis son horaire en français et les cinq prochaines dates dans le fuseau de ton choix. | Question de départ et fuseau réellement sélectionné. |
| outils/cron-explique/fiche.fr.md:1 | Une expression cron indique quand lancer une tâche. Ses cinq champs fixent la minute, l'heure, le jour du mois, le mois et le jour de la semaine. Saisis une expression Unix pour lire son sens en français et vérifier les cinq prochaines exécutions dans ton fuseau horaire. | `Une expression cron indique quand lancer une tâche. Par exemple, « 30 8 * * 1-5 » veut dire « du lundi au vendredi à 8 h 30 ». Ici, tu peux lire les cinq champs du cron Unix en français et voir les cinq prochaines exécutions dans le fuseau choisi.` | L’exemple du champ donne immédiatement la réponse. Le tableau détaille déjà les champs. |
| outils/cron-explique/fiche.fr.md:5 | Que signifie l'astérisque ? | `Que veut dire « * » ?` | Montre le signe qu’on cherche. |
| outils/cron-explique/fiche.fr.md:6 | `L'astérisque accepte toutes les valeurs du champ. Dans « 30 8 * * 1-5 », le champ des mois est « * » : tous les mois sont inclus.` | `« * » veut dire « toutes les valeurs ». À la place du mois, ça veut dire « tous les mois ».` | Pas besoin de répéter le cron entier. |
| outils/cron-explique/fiche.fr.md:8 | Et si je précise aussi le jour du mois ? | Comment programmer le lundi et le 1er du mois ? | Question compréhensible seule. |
| outils/cron-explique/fiche.fr.md:9 | `Avec le cron Unix de référence, l'un ou l'autre suffit : « 30 8 1 * 1 » vise chaque lundi et chaque premier du mois, sans exiger que les deux coïncident.` | `Avec « 30 8 1 * 1 », la tâche démarre à 8 h 30 tous les lundis et tous les 1ers du mois. Si le 1er tombe un lundi, elle ne démarre qu’une fois.` | Traite le cas ambigu. |
| outils/cron-explique/fiche.fr.md:11 | Les expressions Quartz sont-elles acceptées ? | Je peux utiliser le format Quartz ? | Même voix que la question précédente. |
| outils/cron-explique/fiche.fr.md:12 | Non. Utilise cinq champs, sans les secondes. Une expression à six champs, ou avec « ? », « L », « W » ou « # », est refusée avec un message clair. | Non. Ici, cron attend cinq champs, sans secondes ni année. Il ne reconnaît pas les opérateurs « ? », « L », « W » et « # ». | Retire le compliment sur le message d’erreur. |
| outils/cron-explique/fiche.fr.md:16-17 | crontab(5) — consulté le 22 décembre 2026. Exemple relu le 22 décembre 2026. | crontab(5) (consultation et relecture de l’exemple : 22 décembre 2026) | Une date visible, deux faits. |
| lib/cron.ts:12 | l'heure | l’heure | Uniformise les messages du champ. |
| lib/cron.ts:36 | `${BORNES[nom].libelle} : « ${partie} » n'est pas une valeur reconnue.` | `valeur inconnue pour ${BORNES[nom].libelle} : « ${partie} ».` | Évite deux introductions successives. |
| lib/cron.ts:42 | `${BORNES[nom].libelle} doit être comprise entre ${min} et ${haut}.` | `pour ${BORNES[nom].libelle}, choisis une valeur entre ${min} et ${haut}.` | Fonctionne aussi pour « le mois ». |
| lib/cron.ts:62 | `Le pas de « ${nom} » doit être d'au moins 1.` | `choisis un pas de 1 ou plus pour « ${nom} ».` | Après le préfixe « Expression Unix : ». |
| lib/cron.ts:215 | Tous | Toutes les valeurs | Convient aussi à Minute et Heure. |
| lib/cron.ts:301 | `Heure sautée le ${label} : ${heure}:${minuteLibelle} n'existe pas (passage à l'heure d'été). Cette exécution n'aura pas lieu.` | `Le ${label}, ${heure}:${minuteLibelle} tombe dans l’heure sautée au passage à l’heure d’été. La tâche ne démarrera pas à cette heure-là.` | Conserve l’heure formatée et la conséquence. |
| lib/cron.ts:309 | `Heure doublée le ${label} : ${heure}:${minuteLibelle} se produit deux fois (retour à l'heure d'hiver).` | `Le ${label}, il sera deux fois ${heure}:${minuteLibelle} à cause du passage à l’heure d’hiver.` | Décrit l’horloge sans promettre deux lancements. |
| lib/cron.ts:321 | `Expression Unix : saisie vide. Donne une expression à cinq champs, par exemple « 30 8 * * 1-5 ».` | `Expression Unix manquante. Essaie « 30 8 * * 1-5 ».` | Exemple directement réutilisable. |
| lib/cron.ts:325 | Format Quartz : six ou sept champs (secondes, années) ne sont pas acceptés. Utilise cinq champs, sans les secondes. | Format Quartz non pris en charge. Garde les cinq champs Unix, sans secondes ni année. | Indique quoi retirer. |
| lib/cron.ts:328 | Expression Unix : il faut exactement cinq champs (minute, heure, jour du mois, mois, jour de la semaine). | Expression Unix : vérifie les cinq champs dans cet ordre : minute, heure, jour du mois, mois, jour de la semaine. | Donne l’ordre de saisie. |
| lib/cron.ts:349 | Le jour du mois et le jour de la semaine sont fixés : l'un ou l'autre suffit, les deux conditions ne doivent pas forcément coïncider. | Tu as précisé le jour du mois et le jour de la semaine. Cron lance la tâche si l’un ou l’autre correspond. | Explique le OU sans double négation. |
| lib/cron.ts:409 | Jour de semaine | Jour de la semaine | Même nom que dans l’erreur. |
| outils/calculateur-cidr/outil.ts:8 | Décompose une adresse IPv4 en notation CIDR : réseau, masque, diffusion, plage et nombre d'hôtes, avec découpage en sous-réseaux. | Trouve le masque et les adresses disponibles à partir d’une IPv4 en notation CIDR. Tu peux aussi découper le réseau en sous-réseaux. | Deux usages plutôt qu’une suite de noms. |
| outils/calculateur-cidr/outil.ts:13 | Découper en /N (facultatif) | Préfixe des sous-réseaux, sans / (facultatif) | Le champ attend des chiffres seuls. |
| outils/calculateur-cidr/fiche.fr.md:1 | Une adresse IPv4 en notation CIDR combine une adresse et un préfixe, par exemple « 192.168.1.10/26 ». Le préfixe indique combien de bits forment la partie réseau. L'outil en déduit l'adresse du réseau, le masque, la diffusion, la plage d'adresses utilisables et le nombre d'hôtes, puis peut découper le réseau en sous-réseaux plus petits. | En notation CIDR, le nombre après la barre indique combien de bits identifient le réseau. Dans 192.168.1.10/26, ce sont les 26 premiers bits de l’adresse IPv4. Le calculateur affiche le réseau, le masque, l’adresse de diffusion et la plage disponible. Tu peux aussi découper ce réseau en sous-réseaux. | Part de la valeur affichée. |
| outils/calculateur-cidr/fiche.fr.md:6 | C'est l'adresse la plus haute du réseau, réservée pour s'adresser à toutes les machines d'un coup. Elle ne peut pas être attribuée à un hôte. | L’adresse de diffusion permet d’envoyer un paquet à tous les hôtes du sous-réseau. Dans un /26, c’est la dernière adresse. Tu ne peux pas l’attribuer à une machine. | Borne la règle pour éviter une contradiction avec /31. |
| outils/calculateur-cidr/fiche.fr.md:8 | Pourquoi deux adresses sont-elles perdues ? | Pourquoi je ne peux pas utiliser les 64 adresses d’un /26 ? | Elles sont réservées, pas perdues. |
| outils/calculateur-cidr/fiche.fr.md:9 | Une adresse pour le réseau lui-même et une pour la diffusion. Avec un /31 (RFC 3021), ces deux adresses deviennent utilisables, notamment pour les liaisons point à point ; un /32 désigne un hôte unique. | La première identifie le réseau et la dernière sert à la diffusion. Il en reste 62 pour tes machines. Sur une liaison point à point en /31, tu peux utiliser les deux adresses (RFC 3021). Un /32 désigne une seule adresse. | Réponse et exceptions séparées. |
| outils/calculateur-cidr/fiche.fr.md:12 | Le /26 fixe les 26 premiers bits : il reste 6 bits pour les hôtes, soit 64 adresses, dont 62 attribuables. Plus le préfixe est grand, plus le réseau est petit. | Sur les 32 bits d’une adresse IPv4, 26 identifient le réseau. Les 6 autres donnent 64 adresses. Plus le préfixe est long, moins tu as d’adresses. | Distingue longueur et valeur. |
| outils/calculateur-cidr/fiche.fr.md:16-17 | RFC 4632 — Classless Inter-domain Routing ; RFC 3021 — Using 31-Bit Prefixes (chacun suivi de « — consulté le 22 décembre 2026. ») | RFC 4632 : Classless Inter-domain Routing ; RFC 3021 : Using 31-Bit Prefixes ; Consultation : 22 décembre 2026. | Deux liens distincts, date commune visible. |
| lib/cidr.ts:47 | Adresse CIDR : saisie vide. Donne une adresse IPv4 avec son préfixe, par exemple « 192.168.1.10/26 ». | Adresse CIDR manquante. Essaie 192.168.1.10/26. | Retire le diagnostic en double. |
| lib/cidr.ts:51 | IPv6 non prise en charge : cet outil traite les adresses IPv4 uniquement. | IPv6 non prise en charge. Utilise une adresse IPv4. | Action possible. |
| lib/cidr.ts:57 | Adresse CIDR : il faut une adresse IPv4 suivie de « /préfixe », par exemple « 192.168.1.10/26 ». | Écris l’adresse IPv4 et son préfixe comme ceci : 192.168.1.10/26. | Pas de pseudo-syntaxe à recopier. |
| lib/cidr.ts:63,67 | `Adresse IPv4 invalide : « ${ipBrut} ». Chaque octet doit être entre 0 et 255.` | `Adresse IPv4 invalide : « ${ipBrut} ». Vérifie les quatre octets : chacun doit aller de 0 à 255.` | Couvre aussi l’octet manquant. |
| lib/cidr.ts:70 | `Préfixe invalide : « ${prefixeBrut} ».` | `Préfixe invalide : « ${prefixeBrut} ». Après le /, écris un entier de 0 à 32.` | Donne les bornes. |
| lib/cidr.ts:90 | Préfixe /32 : une seule adresse (l’hôte lui-même). | Un /32 désigne une seule adresse. | Pas de parenthèse. |
| lib/cidr.ts:95 | Préfixe /31 : les deux adresses sont utilisables (RFC 3021). | Sur une liaison point à point en /31, tu peux utiliser les deux adresses (RFC 3021). | Condition d’usage. |
| lib/cidr.ts:117 | `Préfixe de découpage invalide : « ${brutDecouper} ».` | `Préfixe de découpage invalide : « ${brutDecouper} ». Écris le nombre sans le /.` | Corrige le piège du champ. |
| outils/decodeur-jwt/outil.ts:8 | Lis l’en-tête et le contenu d’un jeton JWT dans ton navigateur, sans jamais en vérifier la signature ni l’envoyer. | Lis l’en-tête et le contenu d’un JWT dans ton navigateur. Le décodeur ne vérifie pas la signature. | L’absence de vérification est une limite, pas un conseil. |
| outils/decodeur-jwt/outil.ts:17 | Rien n'est envoyé ni enregistré. Par prudence, colle un exemple plutôt qu'un vrai secret de production. | Utilise un jeton de test, pas un jeton de production. Ton jeton n'est envoyé ni enregistré. | Précaution avant la saisie. Apostrophe droite attendue par tests/site.spec.ts:119. |
| outils/decodeur-jwt/fiche.fr.md:1 | Un jeton JWT (JSON Web Token) transporte des informations en trois parties séparées par des points : un en-tête, un contenu et une signature, tous encodés en base64url. Cet outil décode les deux premières parties pour que tu puisses les lire dans ton navigateur. La signature n'est jamais vérifiée ici : le contenu peut donc avoir été modifié. | Un JWT (JSON Web Token) signé se reconnaît à ses trois parties en base64url, séparées par des points : l’en-tête, le contenu et la signature. Le décodeur affiche les deux premières dans ton navigateur. Il ne vérifie pas la signature. Le contenu a donc pu être modifié. | Décrit le format compact sans assimiler décodage et vérification. |
| outils/decodeur-jwt/fiche.fr.md:5 | Pourquoi la signature n'est-elle pas vérifiée ? | Pourquoi le décodeur ne vérifie pas la signature ? | Nomme l’acteur. |
| outils/decodeur-jwt/fiche.fr.md:6 | Vérifier la signature demande la clé secrète ou publique, qui ne doit jamais quitter le serveur. Ce décodeur lit seulement ce qui est déjà public dans le jeton. | Selon l’algorithme, il faut une clé publique de confiance ou un secret partagé. Ce décodeur ne demande ni l’un ni l’autre. Ne colle jamais de clé secrète ici. | Une clé publique peut circuler. Un contenu lisible peut être confidentiel. |
| outils/decodeur-jwt/fiche.fr.md:8 | Que veut dire « alg : none » ? | Que veut dire « alg: none » ? | Identique à l’alerte. |
| outils/decodeur-jwt/fiche.fr.md:9 | L'en-tête annonce qu'aucun algorithme n'a été utilisé : le jeton n'est pas signé. Un serveur correctement configuré refuse ce type de jeton. | Le jeton n’est pas signé. Si ton serveur attend une signature, il doit le refuser. | N’impose pas cette règle à tous les usages. |
| outils/decodeur-jwt/fiche.fr.md:11 | Comment savoir si le jeton est expiré ? | Comment savoir si mon jeton a expiré ? | Français courant. |
| outils/decodeur-jwt/fiche.fr.md:12 | Le champ « exp » contient la date d'expiration en secondes. L'outil la compare à l'horloge du navigateur et signale un jeton expiré, ou l'absence de ce champ. | Le champ « exp » donne la date d’expiration en secondes depuis le 1er janvier 1970 à minuit UTC. Le décodeur la compare à l’heure de ton navigateur. Il te prévient si la date est passée ou si « exp » manque ou n’est pas un nombre. | Précise l’origine et les deux cas de l’alerte. |
| outils/decodeur-jwt/fiche.fr.md:16-17 | RFC 7519 — JSON Web Token ; RFC 7515 — JSON Web Signature (chacun suivi de « — consulté le 22 décembre 2026. ») | RFC 7519 : JSON Web Token ; RFC 7515 : JSON Web Signature ; Consultation : 22 décembre 2026. | Deux liens, date commune visible. |
| lib/jwt.ts:36,64 | `base64 invalide dans ${partie}` | `Encodage base64url incorrect dans ${partie}. Vérifie que tu as copié le jeton en entier.` | Nomme le format et une vérification simple. Employer « l’en-tête » en ligne 64. |
| lib/jwt.ts:41 | `JSON invalide dans ${partie}` | `Le texte décodé dans ${partie} n’est pas du JSON valide.` | Distingue lecture du texte et format JSON. |
| lib/jwt.ts:48 | Jeton : saisie vide. Colle un JWT à trois parties (en-tête, contenu, signature). | Colle un JWT de test au format en-tête.contenu.signature. | Donne les séparateurs. |
| lib/jwt.ts:52 | JWE non pris en charge : ce jeton a cinq parties (chiffré). Cet outil décode les JWT signés, pas les JWE. | Ces cinq parties ressemblent à un JWE. Le décodeur ne peut pas déchiffrer ce jeton. | Le nombre de parties ne prouve pas le format. |
| lib/jwt.ts:57 | `Format JWT invalide : ${parties.length} parties au lieu de trois (en-tête, contenu, signature).` | `Le décodeur attend trois parties séparées par des points. Nombre de parties reçues : ${parties.length}.` | Évite « 1 parties ». |
| lib/jwt.ts:78 | Signature non vérifiée : ce décodeur lit le contenu sans vérifier la signature. | Signature non vérifiée. Le contenu a pu être modifié. | Remplace la répétition par le risque. |
| lib/jwt.ts:81 | alg: none — ce jeton n’est pas signé. Ne lui accorde aucune confiance. | « alg: none » indique que le jeton n’est pas signé. Ne l’utilise pas comme preuve d’identité. | Précise le risque. |
| lib/jwt.ts:93 | Pas de champ exp : la date d’expiration n’est pas indiquée. | Expiration inconnue : le champ « exp » manque ou n’est pas un nombre. | Couvre aussi une valeur non numérique. |
| pages/github-actions.astro:21 | Constructeur GitHub Actions | GitHub Actions : constructeur de pipeline · ODT Ops | Plateforme en tête, même suffixe que les outils. |
| pages/gitlab-ci.astro:21 | Constructeur GitLab CI | GitLab CI : constructeur de pipeline · ODT Ops | Distingue les deux onglets du navigateur. |
| pages/github-actions.astro:24 | Définition entière de la fiche commune (citée ci-dessous) | Prépare un workflow GitHub Actions pour Node.js. Le schéma montre les dépendances entre jobs et tu peux télécharger le YAML sans lancer le workflow. | Description propre à GitHub. |
| pages/gitlab-ci.astro:24 | Définition entière de la fiche commune (citée ci-dessous) | Crée ton fichier .gitlab-ci.yml pour Node.js. Organise les jobs par étape et vérifie leur ordre dans le schéma avant de télécharger le YAML. | Nomme le fichier GitLab. |
| pages/github-actions.astro:36 | Assemble les jobs sans les exécuter. Ne colle aucun secret. | Un workflow GitHub Actions décrit les jobs que GitHub doit lancer dans ton dépôt. Dans cet exemple Node.js, le lint et les tests peuvent tourner en parallèle. Modifie les blocs pour voir le YAML de .github/workflows/ci.yml. Ici, aucun job ne démarre. Ne colle aucun secret. | Définition et exemple propres à GitHub. |
| pages/gitlab-ci.astro:36 | Assemble les jobs sans les exécuter. Ne colle aucun secret. | Un pipeline GitLab CI regroupe des jobs par étape dans le fichier .gitlab-ci.yml. Dans cet exemple Node.js, la compilation attend la fin des contrôles de sécurité. Quand tu déplaces un job, le schéma et le YAML changent ensemble. Rien ne s’exécute ici. Ne colle aucun secret. | Donne une dépendance visible dans l’exemple GitLab. |
| outils/constructeur-pipeline/fiche.fr.md:1 | Un constructeur de pipeline CI/CD assemble des étapes, des jobs et des blocs pour produire un fichier d'intégration continue prêt à coller dans ton dépôt, sans rien exécuter. Chaque bloc correspond à une brique réelle — préparation, cache, lint, tests, contrôles de sécurité, build, image Docker, approbation, déploiement — et le code est régénéré à chaque changement depuis le même modèle. Aucun secret n'est demandé ni conservé. | Un constructeur de pipeline CI/CD transforme tes choix en fichier YAML. Tu peux par exemple ajouter un contrôle de sécurité avant la compilation. Le schéma et le code se mettent à jour ensemble. Le constructeur ne lance aucun job et ne demande aucun secret. | Définition commune de repli uniquement. Les pages utilisent les deux variantes ci-dessus. |
| pages/github-actions.astro:56-57 et pages/gitlab-ci.astro:56-57 | Comprendre + définition commune | Comprendre le pipeline | Garder ce titre seul avant la FAQ. La définition est déjà en tête. |
| outils/constructeur-pipeline/fiche.fr.md:5 | Pourquoi le code change-t-il quand je change de techno ? | Si je passe de GitHub Actions à GitLab CI ou l’inverse, est-ce que je garde mes modifications ? | Vrai risque du sélecteur. |
| outils/constructeur-pipeline/fiche.fr.md:6 | Le modèle reste identique : seuls le générateur et ses règles changent. Chaque techno a sa façon d'exprimer le cache, la matrice de versions ou l'approbation. Le schéma, lui, ne bouge pas. | Non. Copie ou télécharge ton YAML avant de changer de plateforme. L’autre page repart du même exemple Node.js, avec une syntaxe différente pour le cache, les matrices de versions et les approbations. | La navigation recharge l’exemple, elle ne convertit pas les modifications (ui/constructeur.ts:394-402). |
| outils/constructeur-pipeline/fiche.fr.md:8 | Les contrôles de sécurité sont-ils exécutés ici ? | Est-ce que le constructeur lance les contrôles de sécurité ? | Distingue le constructeur du runner. |
| outils/constructeur-pipeline/fiche.fr.md:9 | Non. L'outil génère seulement le code qui les exécutera chez toi. Les snippets de référence ont été passés dans les validateurs de chaque techno, mais aucun pipeline n'a été lancé. | Non. Les contrôles s’exécutent quand tu lances le pipeline sur ta plateforme. Seule la syntaxe des exemples de référence a été vérifiée. | Pas de promesse de validation du YAML personnalisé. |
| outils/constructeur-pipeline/fiche.fr.md:11 | Puis-je importer mon pipeline existant ? | Je peux importer mon fichier YAML ? | Nomme l’entrée attendue. |
| outils/constructeur-pipeline/fiche.fr.md:12 | Non, pas en v1. Revenir du code aux blocs perdrait tout ce que le modèle ne connaît pas. Le schéma peut toutefois être lu à partir d'un fichier dans d'autres outils du site. | Non. Tu pars de l’exemple Node.js. Les blocs ne couvrent pas toutes les options d’un fichier YAML existant. | Aucun importeur dans le registre. |
| outils/constructeur-pipeline/fiche.fr.md:14 | Que deviennent mes saisies ? | Comment garder mon travail ? | Pose la question de la sauvegarde. |
| outils/constructeur-pipeline/fiche.fr.md:15 | Elles disparaissent au rechargement : tout se passe dans ton navigateur, sans compte ni stockage. | Copie ou télécharge le YAML avant de recharger la page. Le constructeur ne sauvegarde pas tes modifications. | Donne les deux sorties disponibles. |
| outils/constructeur-pipeline/fiche.fr.md:19-21 | Syntaxe GitHub Actions ; Syntaxe GitLab CI ; Environnements GitHub Actions (chaque lien suivi de « — consulté le 22 décembre 2026. ») | Syntaxe GitHub Actions ; Syntaxe GitLab CI ; Environnements GitHub Actions ; Consultation : 22 décembre 2026. | Garder les trois liens et rendre la date visible une fois. |
| ui/constructeur.ts:84 | Ajouter un security gate | Ajouter un contrôle de sécurité | Même vocabulaire que la FAQ. Ce bouton n’est pas un bloc du catalogue. |
| ui/constructeur.ts:90 | `CodeQL exige GitHub Actions. Utilise ${nomRemplacant(b.remplace)} ici.` | `Le constructeur propose CodeQL sur GitHub Actions. Pour GitLab CI, choisis ${nomRemplacant(b.remplace)}.` | Limite du constructeur, pas de CodeQL en général. |
| ui/constructeur.ts:90 | Non pris en charge ici. | Ce bloc n’est pas disponible pour cette plateforme. | Identifie la cause du bouton désactivé. |
| ui/constructeur.ts:144 | Les jobs d’une même étape tournent en parallèle. Chaque étape attend la réussite de tous les jobs de l’étape précédente, ce qui donne à la fois le schéma et le code. | Les jobs d’une même étape peuvent tourner en parallèle. L’étape suivante attend que tous ces jobs réussissent. | La disponibilité des runners compte. |
| ui/constructeur.ts:179 | Sélectionne un job dans le schéma ou la composition pour le réordonner ou le retirer. | Choisis un job dans le schéma ou la liste. Tu pourras le déplacer ou le retirer. | Évite « le réordonner ». |
| ui/constructeur.ts:209 | `À régler chez toi : les secrets (jetons, KUBECONFIG), le registre de l’image et l’environnement de déploiement. Versions relevées le ${VERSIONS.releve}.` | `Avant de lancer le pipeline, vérifie le registre de l’image et l’environnement de déploiement. Configure tes secrets (jetons, KUBECONFIG) sur ta plateforme CI. Versions au ${VERSIONS.releve}.` | Précise où mettre les secrets. |
| ui/constructeur.ts:245 | Options enregistrées. | Options appliquées. | Ne suggère pas une sauvegarde durable. |
| ui/constructeur.ts:287 | Ce job n'a pas d'option. | Aucune option pour ce job. | État bref dans le panneau. |
| outils/constructeur-pipeline/appliquer.ts:15 | `la valeur « ${valeur} » contient un caractère ou un motif interdit.` | Cette option contient du texte interdit. Vérifie les retours à la ligne et les expressions de commande. | Ne réaffiche pas la saisie. |
| outils/constructeur-pipeline/appliquer.ts:65 | `Aucun job dans l'étape ${etape.titre} pour accueillir ce bloc.` | `L’étape « ${etape.titre} » ne contient aucun job. Choisis une étape avec un job.` | Donne une issue. |
| outils/constructeur-pipeline/appliquer.ts:95 | `Aucun job cible dans l'étape ${etapeCible.titre}.` | `Choisis une autre étape : « ${etapeCible.titre} » ne contient aucun job.` | Explique le refus du déplacement. |
| outils/constructeur-pipeline/appliquer.ts:135 | `Le job « ${job.titre} » produit l'artefact « ${produit} », utilisé ailleurs ; retirez d'abord le bloc qui s'en sert.` | `Le job « ${job.titre} » produit l’artefact « ${produit} ». Retire d’abord le bloc qui utilise cet artefact.` | Tutoiement et ordre des opérations. |
| outils/constructeur-pipeline/appliquer.ts:152 | `Ce bloc produit l'artefact « ${produit} », utilisé ailleurs ; retirez d'abord le bloc qui s'en sert.` | `Ce bloc produit l’artefact « ${produit} ». Retire d’abord le bloc qui utilise cet artefact.` | Même règle pour le bloc. |
| outils/constructeur-pipeline/cibles/github.ts:54,167-168 | `{bloc} n'est pas généré par GitHub Actions` ou `« {bloc} » n'est pas pris en charge par GitHub Actions` avec suggestion éventuelle | `Le constructeur ne génère pas « {bloc} » pour GitHub Actions. Essaie « {remplaçant} » à la place.` | Garder la seconde phrase uniquement si un remplaçant existe. |
| outils/constructeur-pipeline/cibles/gitlab.ts:148-149 | `« ${bloc.titre} » n'est pas pris en charge par GitLab CI` avec « Semgrep » fait la même analyse ici | `Le constructeur ne génère pas « ${bloc.titre} » pour GitLab CI. Pour l’analyse statique, essaie Semgrep.` | Même condition. Ne promet pas les mêmes résultats. |
| lib/graphe/index.ts:51 | Trop de nœuds : le schéma est limité à 300 nœuds. | Le schéma dépasse la limite de 300 nœuds. Réduis le nombre de nœuds. | Indique la limite et la correction. |
| ui/client.ts:48 | Erreur du moteur de calcul. | Le calcul a échoué. Vérifie ta saisie et réessaie. | Permet de réessayer sans recharger. |
| ui/client.ts:66 | Calcul arrêté après 2 s : l’entrée est trop complexe. | Calcul arrêté après 2 s. Essaie avec moins de données. | Le délai seul ne prouve pas la cause. |
| worker/executeur.ts:33 | Entrée trop grande : plus de 1 Mo. Colle un texte plus court. | Ta saisie dépasse 1 Mo. Raccourcis le texte. | Conserve le seuil. |
| ui/rendu.ts:115 | Schéma : voir la brique graphe. | Le schéma ne s’affiche pas ici. | Message de repli, pas de jargon interne. |
| ui/rendu.ts:123 | Danger | Erreur | Une erreur de saisie n’est pas un danger. Conserver les alertes de sécurité de la ligne 39. |
| pages/mentions-legales.astro:8 | Éditeur, hébergeur, crédits et licences du site ODT Ops. | Qui édite et héberge ODT Ops ? Retrouve les coordonnées de l’éditeur et les licences du code et des contenus. | Description autonome sans modifier les mentions obligatoires. |
| pages/mentions-legales.astro:33-35 | Code sous licence Apache-2.0. Textes, guides et mise en forme des données sous licence CC-BY-4.0, à créditer « Djihadi Ahamdy ». Les données et bibliothèques tierces gardent leur licence (notices tierces). | Le code est sous licence Apache-2.0. Les textes, les guides et la mise en forme des données sont sous licence CC-BY-4.0. Si tu les réutilises, cite « Djihadi Ahamdy ». Les données et bibliothèques tierces gardent leur licence (notices tierces). | Garde le périmètre, le crédit et les trois liens. |
| pages/confidentialite.astro:8 | Ce que le site enregistre et ce qu'il n'enregistre pas : aucun compte, aucun traceur, aucun envoi de données. | Tes saisies restent dans ton navigateur. Consulte la liste des informations que le serveur enregistre quand tu ouvres une page. | Distingue calcul et accès HTTP. |
| pages/confidentialite.astro:14 | ODT Ops fonctionne entièrement dans ton navigateur : aucune saisie n'est envoyée, conservée ni placée dans l'URL. | Ton navigateur fait les calculs. ODT Ops ne transmet pas tes saisies au serveur, ne les conserve pas et ne les ajoute pas à l’URL. | Précise qui fait quoi. |
| pages/confidentialite.astro:16 | Aucun compte, aucun traceur | Comptes et cookies | Évite la reprise du slogan. |
| pages/confidentialite.astro:18-20 | Le site ne crée pas de compte, ne pose aucun cookie, n'utilise aucun script de mesure et n'enregistre rien dans ton navigateur (ni localStorage, ni sessionStorage). Il n'y a donc pas de bandeau de consentement. | Tu n’as pas besoin de compte. Le site ne dépose aucun cookie et n’utilise pas de script de mesure d’audience. Il n’y a donc pas de bandeau de consentement. Le site n’écrit rien dans localStorage ni dans sessionStorage. | Conserve les deux mécanismes de stockage sans confondre cache et saisies. |
| pages/confidentialite.astro:23 | Ce que lisent les journaux du serveur | Ce que le serveur enregistre | Les journaux ne lisent rien. |
| pages/confidentialite.astro:25-29 | Le serveur tient un journal d'accès réduit à quatre informations : la date, le chemin demandé (sans les paramètres), le code de réponse et la taille de la réponse. Ni adresse IP ni navigateur n'y figurent. Les visites issues d'un moteur de recherche ou d'une IA ne sont pas identifiables, puisque la page d'origine n'est pas journalisée. | Le journal d’accès du site contient la date, le chemin demandé sans ses paramètres, le code de réponse et la taille de la réponse. Il ne contient ni ton adresse IP, ni le nom de ton navigateur, ni la page d’origine. Ce journal ne permet donc pas de savoir si tu viens d’un moteur de recherche ou d’une IA. | Sans gras. Limite la portée au journal du site. |
| pages/confidentialite.astro:32 | À propos de Traefik | Journaux de Traefik | Distingue les deux journaux. |
| pages/confidentialite.astro:34-35 | Le reverse proxy d'hébergement (Traefik) peut tenir ses propres journaux. Leur contenu est vérifié et documenté côté serveur avant la mise en ligne. | Les requêtes passent aussi par Traefik, le reverse proxy de l’hébergement. Il peut tenir ses propres journaux. Avant la mise en ligne, on vérifie et on documente leur contenu sur le serveur. | Conserve la réserve et le moment du contrôle, sans attribuer à Traefik les exclusions du site. |
| pages/methode.astro:8 | Comment les résultats, les alertes et les chiffres d'ODT Ops sont produits, datés et sourcés. | Comment ODT Ops interprète un cron, construit un pipeline et vérifie que tes saisies restent dans ton navigateur. | Annonce les exemples réels. |
| pages/methode.astro:14 | Chaque outil donne un résultat, l'explique en français et signale le piège. Voici comment. | `« 30 8 1 * 1 » lance une tâche tous les lundis et tous les premiers du mois. Pas seulement les mois qui commencent un lundi.` | Commence par le piège. |
| pages/methode.astro:16 | Expliquer, pas seulement répondre | Comment lire les deux champs de jour | Titre lié à l’exemple. |
| pages/methode.astro:18-20 | Le résultat s'accompagne de son sens : une expression cron est traduite en français, un masque réseau est décomposé champ par champ. Les pièges connus sont signalés (le « 1er du mois et lundi » d'un cron, par exemple). | Le premier « 1 » désigne le premier jour du mois. Le second désigne le lundi. Cron expliqué affiche le détail des cinq champs et les prochaines dates dans le fuseau que tu choisis. | Donne la lecture au lieu de la promettre. |
| pages/methode.astro:23 | Dater et sourcer | Comment sourcer un résultat | Relie les références au résultat. |
| pages/methode.astro:25-26 | Chaque chiffre, version ou exemple porte sa source et sa date de consultation. Quand deux sources se contredisent, le désaccord est affiché plutôt que tranché en silence. | Sous les questions, tu trouveras les références et leur date de consultation. Pour le calculateur CIDR, la RFC 3021 explique pourquoi les deux adresses d’un /31 sont utilisables sur une liaison point à point. En cas de désaccord entre sources, la fiche le précise. | Pas de promesse de citation pour chaque chiffre. |
| pages/methode.astro:29 | Construire en voyant | Du schéma au YAML | Nomme les deux vues. |
| pages/methode.astro:31-32 | Le constructeur de pipeline écrit du code à partir d'un modèle : le code et le schéma restent synchronisés. Le code produit est contrôlé dans sa forme, pas exécuté ici. | Quand tu déplaces un job, le constructeur met à jour le schéma et le YAML à partir du même modèle. Les contrôles de syntaxe portent sur les exemples de référence. Le site ne lance pas ton pipeline. | Sépare génération, contrôle et exécution. |
| pages/methode.astro:35 | Prouver la confidentialité | Comment vérifier que tes saisies restent locales | Décrit la portée du test. |
| pages/methode.astro:37-38 | La politique de sécurité du navigateur interdit toute connexion vers un autre site, et un test automatique le vérifie à chaque changement. Rien de ce que tu colles ne sort de ton navigateur. | La politique de sécurité du site bloque les connexions des scripts à d’autres domaines. À chaque changement, un test entre un texte repère dans l’outil cron et vérifie qu’il n’apparaît dans aucune URL demandée. | Décrit la portée de tests/site.spec.ts:39-52. |

## Textes conservés

Une entrée par libellé ou message témoin, sans recompter ses reprises. Les valeurs techniques, noms propres, exemples de code, options et pages internes de test ne participent pas au décompte éditorial.

- layouts/Base.astro:43 Navigation principale
- layouts/Base.astro:44 Outils
- layouts/Base.astro:49 Pipeline
- layouts/Base.astro:51 Cron
- layouts/Base.astro:61 Mentions légales
- layouts/Base.astro:62 Confidentialité
- layouts/Base.astro:62 Méthode
- pages/index.astro:16 Catalogue / {n} outils
- pages/index.astro:20 Rechercher un outil
- pages/404.astro:6 Page introuvable · ODT Ops
- pages/404.astro:8 Page introuvable
- pages/mentions-legales.astro:7 Mentions légales · ODT Ops
- pages/mentions-legales.astro:14 Éditeur
- pages/mentions-legales.astro:22 Hébergeur
- pages/mentions-legales.astro:30 Crédits et licences
- pages/confidentialite.astro:7 Confidentialité · ODT Ops
- pages/confidentialite.astro:38 Contact
- pages/methode.astro:7 Méthode · ODT Ops
- pages/outils/[slug].astro:84 Comprendre
- pages/outils/[slug].astro:94 Références :
- pages/github-actions.astro:28 Automatisation / Node.js
- pages/github-actions.astro:29 Constructeur de pipeline
- pages/github-actions.astro:31 Cible
- pages/github-actions.astro:39 Blocs
- pages/github-actions.astro:40 Ordre
- pages/github-actions.astro:41 Schéma
- pages/github-actions.astro:42 Code
- outils/cron-explique/outil.ts:14 Expression Unix
- outils/cron-explique/outil.ts:15 Fuseau horaire
- outils/cron-explique/outil.ts:27 Lecture
- outils/cron-explique/outil.ts:30 Les cinq champs
- outils/cron-explique/outil.ts:36 Prochaines exécutions
- outils/calculateur-cidr/outil.ts:12 Adresse CIDR
- outils/calculateur-cidr/outil.ts:24 Adresses utilisables
- outils/calculateur-cidr/outil.ts:27 Adresse réseau
- outils/calculateur-cidr/outil.ts:32 Découpage en {n} sous-réseaux
- outils/decodeur-jwt/outil.ts:15 Jeton JWT
- outils/decodeur-jwt/outil.ts:27 En-tête
- outils/decodeur-jwt/outil.ts:28 Contenu
- lib/jwt.ts:90 Jeton expiré depuis le {date}.
- lib/cidr.ts:126 Le préfixe de découpage (/{q}) doit être plus grand que celui du réseau (/{préfixe}).
- ui/constructeur.ts:78 Annuler
- ui/constructeur.ts:82 Contrôles
- ui/constructeur.ts:141 Lire les dépendances
- ui/constructeur.ts:153 Composition · {n} étapes
- ui/constructeur.ts:183 Options
- ui/constructeur.ts:184 Monter
- ui/constructeur.ts:185 Descendre
- ui/constructeur.ts:186 Retirer
- ui/constructeur.ts:198 Copier
- ui/constructeur.ts:200 Télécharger
- ui/constructeur.ts:203 Code généré
- ui/constructeur.ts:239 Bloc {titre} ajouté.
- ui/constructeur.ts:241 Job retiré.
- ui/constructeur.ts:243 Job déplacé.
- ui/constructeur.ts:307 Enregistrer
- ui/constructeur.ts:351 Modifications annulées.
- ui/constructeur.ts:361 Copié
- ui/rendu.ts:37 Info
- ui/rendu.ts:38 Attention
- ui/rendu.ts:39 Danger
- ui/rendu.ts:68 Copier la phrase
- worker/executeur.ts:25 Outil introuvable : {slug}
- outils/constructeur-pipeline/constructeur.ts:30 Cible inconnue : {cible}.
- outils/constructeur-pipeline/appliquer.ts:48 Bloc inconnu : {id}.
- outils/constructeur-pipeline/appliquer.ts:50 Étape inconnue : {id}.
- outils/constructeur-pipeline/appliquer.ts:102 Élément inconnu : {id}.
- outils/constructeur-pipeline/cibles/github.ts:133 Bloc inconnu ignoré : {bloc}.
