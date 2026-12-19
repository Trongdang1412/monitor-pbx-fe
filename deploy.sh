#!/usr/bin/env bash
# Deploy frontend bằng Helm. Chạy trên host access (cần aws, kubectl, helm).
# Dùng: ./deploy.sh <image-tag>
set -euo pipefail

TAG="${1:?Thiếu image tag. Dùng: ./deploy.sh <image-tag>}"
NAMESPACE="${NAMESPACE:-trongdc-ns}"
RELEASE="${RELEASE:-trongdc-monitor-pbx}"
AWS_REGION="${AWS_REGION:-ap-southeast-1}"
ECR_REGISTRY="${ECR_REGISTRY:-040954566426.dkr.ecr.${AWS_REGION}.amazonaws.com}"
CHART_DIR="$(cd "$(dirname "$0")" && pwd)/helm"

# Không có kubeconfig thì kubectl/helm gọi localhost:8080, trên máy Jenkins đó là chính Jenkins
SERVER="$(kubectl config view --minify -o jsonpath='{.clusters[0].cluster.server}' 2>/dev/null || true)"
if [ -z "$SERVER" ]; then
  echo "LỖI: user $(id -un) chưa có kubeconfig (KUBECONFIG=${KUBECONFIG:-chưa đặt})" >&2
  exit 1
fi
echo "==> Cụm K8s: ${SERVER}"
kubectl version --request-timeout=10s

echo "==> Namespace ${NAMESPACE}"
kubectl get namespace "$NAMESPACE" >/dev/null 2>&1 || kubectl create namespace "$NAMESPACE"

# Token ECR chỉ sống 12 giờ nên tạo lại secret mỗi lần deploy
echo "==> Làm mới secret ecr-cred"
ECR_PASSWORD="$(aws ecr get-login-password --region "$AWS_REGION")"
kubectl create secret docker-registry ecr-cred -n "$NAMESPACE" \
  --docker-server="$ECR_REGISTRY" \
  --docker-username=AWS \
  --docker-password="$ECR_PASSWORD" \
  --dry-run=client -o yaml | kubectl apply -f -

echo "==> Helm upgrade ${RELEASE}, tag ${TAG}"
if ! helm upgrade --install "$RELEASE" "$CHART_DIR" \
  -n "$NAMESPACE" \
  -f "$CHART_DIR/values-edit.yaml" \
  --set-string image.tag="$TAG" \
  --wait --timeout 3m; then
  SELECTOR="app.kubernetes.io/instance=${RELEASE}"
  echo "==> Deploy lỗi, thông tin để tìm nguyên nhân:" >&2
  kubectl get pods -n "$NAMESPACE" -l "$SELECTOR" -o wide >&2 || true
  kubectl describe pods -n "$NAMESPACE" -l "$SELECTOR" >&2 || true
  kubectl logs -n "$NAMESPACE" -l "$SELECTOR" --tail=50 >&2 || true
  kubectl logs -n "$NAMESPACE" -l "$SELECTOR" --tail=50 --previous >&2 || true
  exit 1
fi

kubectl get pods,svc -n "$NAMESPACE" -l "app.kubernetes.io/instance=${RELEASE}" -o wide
