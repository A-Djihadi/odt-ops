// Reference output, Jenkins declarative pipeline.
// Plugins: workflow-aggregator, docker-workflow, jobcacher, kubernetes-cli, credentials-binding, git.
// CodeQL has no official Jenkins step: the generator refuses that block.
pipeline {
  agent none
  options {
    timeout(time: 60, unit: 'MINUTES')
  }
  stages {
    stage('Verify') {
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
        // Jenkins rejects matrix inside parallel: the generator writes one branch per version.
        stage('Tests (24)') {
          agent { docker { image 'node:24-alpine' } }
          steps {
            sh 'npm ci --cache .npm --prefer-offline'
            sh 'npm test'
          }
        }
        stage('Tests (26)') {
          agent { docker { image 'node:26-alpine' } }
          steps {
            sh 'npm ci --cache .npm --prefer-offline'
            sh 'npm test'
          }
        }
        stage('Secrets (gitleaks)') {
          agent { docker { image 'zricethezav/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f'; args '--entrypoint=' } }
          steps {
            sh 'gitleaks git . --redact'
          }
        }
        stage('Dependencies (trivy)') {
          agent { docker { image 'aquasec/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36'; args '--entrypoint=' } }
          steps {
            sh 'trivy --cache-dir .trivycache fs --scanners vuln,misconfig --severity HIGH,CRITICAL --exit-code 1 .'
          }
        }
        stage('Code (semgrep)') {
          agent { docker { image 'semgrep/semgrep:1.190.0@sha256:7addb2e70ff1a67e571b3b5ace219c6148b3cb0ba533008a6e1cf5d6ef164402' } }
          environment { HOME = "${WORKSPACE}" }
          steps {
            sh 'semgrep scan --config p/default --error --metrics=off .'
          }
        }
        stage('Dockerfile (hadolint)') {
          agent { docker { image 'hadolint/hadolint:v2.17.0-alpine@sha256:4bddb3dfc0f5183dfd32ddd0d63b4371a472b1845dd967aef63bc2cd7a89a480' } }
          steps {
            sh 'hadolint Dockerfile'
          }
        }
      }
    }
    stage('Build') {
      agent { docker { image 'node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f' } }
      steps {
        sh 'npm ci --cache .npm --prefer-offline'
        sh 'npm run build'
        archiveArtifacts artifacts: 'dist/**', fingerprint: true
      }
    }
    stage('Image') {
      when { branch 'main' }
      agent any
      environment { IMAGE = 'registry.example.com/my-app' }
      steps {
        withCredentials([usernamePassword(credentialsId: 'registry', usernameVariable: 'REG_USER', passwordVariable: 'REG_PASS')]) {
          sh 'echo "$REG_PASS" | docker login registry.example.com -u "$REG_USER" --password-stdin'
        }
        sh 'docker build -t "$IMAGE:$GIT_COMMIT" .'
        sh 'docker push "$IMAGE:$GIT_COMMIT"'
        sh '''docker inspect --format '{{index .RepoDigests 0}}' "$IMAGE:$GIT_COMMIT" > image.txt'''
        stash name: 'image', includes: 'image.txt'
      }
    }
    stage('Approve') {
      when { branch 'main' }
      input {
        message 'Deploy to production?'
        ok 'Deploy'
      }
      steps {
        echo 'Approved'
      }
    }
    stage('Deploy') {
      when { branch 'main' }
      agent any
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
