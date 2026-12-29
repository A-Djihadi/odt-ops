#!/usr/bin/env bash
# Juge extérieur du validateur Kubernetes (ticket 14) : kubeconform -strict sur
# le corpus, pour les trois versions, avec les schémas de yannh au même commit
# que data/kubernetes/. Écrit fixtures/kubeconform.json, que
# src/outils/validateur-kubernetes/kubeconform.test.ts compare document par
# document au verdict du validateur.
#
#   bash scripts/kubeconform.sh
set -euo pipefail
cd "$(dirname "$0")/.."

IMAGE=ghcr.io/yannh/kubeconform:v0.8.0
COMMIT=d1c4696e4196b30341bd6831f1eaead0585ce936
DOSSIER=src/outils/validateur-kubernetes/fixtures
SCHEMAS="https://raw.githubusercontent.com/yannh/kubernetes-json-schema/${COMMIT}/{{.NormalizedKubernetesVersion}}-standalone{{.StrictSuffix}}/{{.ResourceKind}}{{.KindSuffix}}.json"

mapfile -t FICHIERS < <(
  ls "$DOSSIER"/fautifs/* 
  echo src/outils/visualiseur-infra/fixtures/microservices-demo.yaml
  echo src/outils/visualiseur-infra/exemple.yaml
  echo docs/references/application.k8s.yaml
)

{
  echo '{'
  premier=1
  for v in 1.36.8 1.37.4 1.38.0; do
    [ $premier -eq 1 ] || echo ','
    premier=0
    echo "\"${v%.*}\":"
    docker run --rm -v "$PWD:/w:ro" -w /w "$IMAGE" -strict -ignore-missing-schemas -verbose -output json \
      -kubernetes-version "$v" -schema-location "$SCHEMAS" "${FICHIERS[@]}" || true
  done
  echo '}'
} > "$DOSSIER/kubeconform.json"
echo "écrit : $DOSSIER/kubeconform.json"
