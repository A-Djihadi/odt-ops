#!/usr/bin/env bash
# Jenkins jetable pour valider le Jenkinsfile et la shared library du catalogue.
# Image épinglée par digest, sans secret, uniquement en CI (jamais en local).
set -euo pipefail

JENKINS_IMAGE="jenkins/jenkins:lts@sha256:161ec15b027ea80911256552191034bf2aaede1aa39dd06ca1fef60d9b585be5"
PLUGINS="workflow-aggregator:608.v67378e9d3db_1 docker-workflow:711.v9a_769b_0e1007 jobcacher:847.v4db_09c58b_7b_3 kubernetes-cli:1.375.v8001982544ba credentials-binding:728.v902a_273b_8947 git:5.11.1"

# Sans wizard, l'image LTS 2.580+ démarre en « FullControlOnceLoggedIn » et
# refuse l'anonyme (403 sur /pipeline-model-converter/validate). On saute le
# wizard : Jenkins reste sans sécurité, l'anonyme a accès au convertisseur.
docker run -d --name jenkins-ci -p 8080:8080 -p 50000:50000 \
  -e JAVA_OPTS="-Djenkins.install.runSetupWizard=false" "$JENKINS_IMAGE"
trap 'docker rm -f jenkins-ci >/dev/null 2>&1 || true' EXIT

# Attendre que Jenkins réponde (au plus 4 minutes).
pret=0
for _ in $(seq 1 120); do
  if curl -sf http://localhost:8080/login >/dev/null; then pret=1; break; fi
  sleep 2
done
if [ "$pret" -ne 1 ]; then echo "Jenkins ne démarre pas" >&2; exit 1; fi

# Installer les plugins du catalogue, puis attendre la fin de l'installation.
docker exec jenkins-ci jenkins-plugin-cli --plugins "$PLUGINS"
for _ in $(seq 1 120); do
  if curl -sf http://localhost:8080/login >/dev/null && ! docker exec jenkins-ci ls /var/jenkins_home/plugins/*.jpi.pinned >/dev/null 2>&1; then
    sleep 2
    break
  fi
  sleep 2
done
# Redémarrer pour charger les plugins, puis attendre le retour.
docker restart jenkins-ci >/dev/null
for _ in $(seq 1 120); do
  if curl -sf http://localhost:8080/login >/dev/null; then break; fi
  sleep 2
done

# Générer la shared library à partir du Jenkinsfile de référence.
node scripts/emettre-shared-library.mjs /tmp

# Valider chaque modèle via le convertisseur de pipeline déclaratif.
valider() {
  local fichier="$1"
  local resultat
  resultat=$(curl -s -X POST "http://localhost:8080/pipeline-model-converter/validate" --data-urlencode "jenkinsfile@$fichier")
  echo "$resultat" | grep -q 'successfully validated' || { echo "Validation échouée pour $fichier : $resultat" >&2; exit 1; }
  echo "Validé : $fichier"
}

valider docs/references/pipeline.Jenkinsfile
valider /tmp/vars-my-shared-library.groovy
echo "Jenkins : Jenkinsfile et shared library validés."
