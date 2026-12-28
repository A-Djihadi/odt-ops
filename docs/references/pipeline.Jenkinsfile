// Reference output, Jenkins declarative pipeline. Same model as the GitHub,
// GitLab and Azure files: 5 stages, 7 jobs, 2 gates.
// Plugins: workflow-aggregator, docker-workflow, jobcacher, kubernetes-cli, credentials-binding, git.
// CodeQL has no official Jenkins step: the generator refuses that block.
pipeline {
  agent none
  options {
    timeout(time: 60, unit: 'MINUTES')
  }
  stages {
    stage('Vérifier') {
      parallel {
        stage('Lint') {
          agent { docker { image 'node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f' } }
          steps {
            cache(caches: [arbitraryFileCache(path: '.npm', cacheValidityDecidingFile: 'package-lock.json')]) {
              sh 'npm ci --cache .npm --prefer-offline'
            }
            sh 'npm run lint'
          }
        }
        stage('Tests (24)') {
          agent { docker { image 'node:24-alpine' } }
          steps {
            cache(caches: [arbitraryFileCache(path: '.npm', cacheValidityDecidingFile: 'package-lock.json')]) {
              sh 'npm ci --cache .npm --prefer-offline'
            }
            sh 'npm test'
          }
        }
        stage('Tests (26)') {
          agent { docker { image 'node:26-alpine' } }
          steps {
            cache(caches: [arbitraryFileCache(path: '.npm', cacheValidityDecidingFile: 'package-lock.json')]) {
              sh 'npm ci --cache .npm --prefer-offline'
            }
            sh 'npm test'
          }
        }
      }
    }
    stage('Sécurité') {
      parallel {
        stage('Secrets (Gitleaks)') {
          agent { docker { image 'zricethezav/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f'; args '--entrypoint=' } }
          steps {
            sh 'gitleaks git . --redact'
          }
        }
        stage('Dépendances (Trivy)') {
          agent { docker { image 'aquasec/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36'; args '--entrypoint=' } }
          steps {
            sh 'trivy --cache-dir .trivycache fs --scanners vuln,misconfig --severity HIGH,CRITICAL --exit-code 1 .'
          }
        }
      }
    }
    stage('Compiler') {
      agent { docker { image 'node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f' } }
      steps {
        cache(caches: [arbitraryFileCache(path: '.npm', cacheValidityDecidingFile: 'package-lock.json')]) {
          sh 'npm ci --cache .npm --prefer-offline'
        }
        sh 'npm run build'
        archiveArtifacts artifacts: 'dist/**', fingerprint: true
      }
    }
    stage('Publier') {
      when { branch 'main' }
      agent any
      environment { IMAGE = 'ghcr.io/my-org/my-app' }
      steps {
        withCredentials([usernamePassword(credentialsId: 'registry', usernameVariable: 'REG_USER', passwordVariable: 'REG_PASS')]) {
          sh 'echo "$REG_PASS" | docker login ghcr.io -u "$REG_USER" --password-stdin'
        }
        sh 'docker build -t "$IMAGE:$GIT_COMMIT" .'
        sh 'docker push "$IMAGE:$GIT_COMMIT"'
        sh '''docker inspect --format '{{index .RepoDigests 0}}' "$IMAGE:$GIT_COMMIT" > image.txt'''
        stash name: 'image', includes: 'image.txt'
      }
    }
    stage('Déployer') {
      when { beforeInput true; branch 'main' }
      agent any
      input {
        message 'Vérifier avant de déployer'
        ok 'Deploy'
      }
      steps {
        unstash 'image'
        withKubeConfig([credentialsId: 'kubeconfig']) {
          sh 'kubectl set image deployment/my-app my-app="$(cat image.txt)"'
          sh 'kubectl rollout status deployment/my-app --timeout=120s'
        }
      }
    }
  }
}
