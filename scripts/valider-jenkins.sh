#!/usr/bin/env bash
# Jenkins jetable pour valider le Jenkinsfile et la shared library du catalogue :
# le convertisseur déclaratif valide la forme, puis la shared library est chargée
# une fois dans un job Pipeline (pipeline echo) qui doit finir en SUCCESS.
# Image épinglée par digest, sans secret, uniquement en CI (jamais en local).
set -euo pipefail

JENKINS_IMAGE="jenkins/jenkins:lts@sha256:161ec15b027ea80911256552191034bf2aaede1aa39dd06ca1fef60d9b585be5"
PLUGINS="workflow-aggregator:608.v67378e9d3db_1 docker-workflow:711.v9a_769b_0e1007 jobcacher:847.v4db_09c58b_7b_3 kubernetes-cli:1.375.v8001982544ba credentials-binding:728.v902a_273b_8947 git:5.11.1"

# Sans wizard, l'image LTS 2.580+ démarre en « FullControlOnceLoggedIn » et
# refuse l'anonyme (403 sur /pipeline-model-converter/validate). On saute le
# wizard : Jenkins reste sans sécurité, l'anonyme a accès au convertisseur.
# ALLOW_LOCAL_CHECKOUT autorise le chargement de la shared library depuis un
# dépôt git local (file://) créé dans le conteneur.
docker run -d --name jenkins-ci -p 8080:8080 -p 50000:50000 \
  -e JAVA_OPTS="-Djenkins.install.runSetupWizard=false -Dhudson.plugins.git.GitSCM.ALLOW_LOCAL_CHECKOUT=true" "$JENKINS_IMAGE"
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
valider /tmp/vars-mySharedLibrary.groovy

# --- Charger la shared library une fois, avec un pipeline echo (ticket 11) ---

# 1. Une bibliothèque minimale (appel echo) dans un dépôt git local, créé dans
#    le conteneur pour que file:// soit lisible par Jenkins. Même couple
#    nom/tirets + identifiant/camelCase que le générateur.
docker exec jenkins-ci sh -c '
  mkdir -p /tmp/lib/vars
  cat > /tmp/lib/vars/mySharedLibrary.groovy <<GROOVY
def call(Map params = [:]) {
  echo "Shared library chargée"
}
GROOVY
  cd /tmp/lib
  git init -q 2>/dev/null || true
  git checkout -q -b main 2>/dev/null || true
  git config user.email ci@example.com
  git config user.name ci
  git add .
  git commit -qm "library"
'

# 2. Un job Pipeline qui charge la bibliothèque (nom à tirets) puis appelle
#    mySharedLibrary() (identifiant camelCase), et vérifie qu'il finit SUCCESS.
cat > /tmp/charger-shared-library.groovy <<'GROOVY'
import jenkins.model.Jenkins
import org.jenkinsci.plugins.workflow.job.WorkflowJob
import org.jenkinsci.plugins.workflow.cps.CpsFlowDefinition
import hudson.model.Result

def nom = 'charger-shared-library'
def j = Jenkins.instanceOrNull
def existant = j.getItemByFullName(nom)
if (existant != null) { existant.delete() }

def corps = '''
library identifier: 'my-shared-library@main', retriever: modernSCM([$class: 'GitSCMSource', remote: 'file:///tmp/lib', credentialsId: ''])
pipeline {
  agent any
  stages {
    stage('Echo') {
      steps {
        script { mySharedLibrary() }
      }
    }
  }
}
'''

def job = j.createProject(WorkflowJob, nom)
job.definition = new CpsFlowDefinition(corps, false)
def build = job.scheduleBuild2(0).get()
def resultat = build.getResult()
println "RESULTAT=${resultat}"
if (resultat != Result.SUCCESS) {
  println build.getLog(200).join("\n")
}
GROOVY

# Jenkins 2.580 exige un crumb CSRF sur /scriptText (même sans sécurité) :
# on récupère le crumb, puis on le renvoie dans l'en-tête Jenkins-Crumb.
CRUMB=""
for _ in $(seq 1 5); do
  CRUMB=$(curl -s -c /tmp/jenkins-cookies.txt http://localhost:8080/crumbIssuer/api/json 2>/dev/null | sed -n 's/.*"crumb":"\([^"]*\)".*/\1/p') || CRUMB=""
  [ -n "$CRUMB" ] && break
  sleep 2
done
[ -n "$CRUMB" ] || { echo "Impossible d'obtenir un crumb CSRF" >&2; exit 1; }
resultat=$(curl -s -b /tmp/jenkins-cookies.txt -H "Jenkins-Crumb: $CRUMB" -X POST "http://localhost:8080/scriptText" --data-urlencode "script@/tmp/charger-shared-library.groovy")
echo "$resultat"
echo "$resultat" | grep -q 'RESULTAT=SUCCESS' || { echo "Échec du chargement de la shared library" >&2; exit 1; }

echo "Jenkins : Jenkinsfile validé, shared library chargée une fois (job SUCCESS)."
