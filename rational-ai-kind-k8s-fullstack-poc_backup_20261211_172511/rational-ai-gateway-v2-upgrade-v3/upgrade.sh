#!/usr/bin/env bash
set -euo pipefail

TARGET_DIR=""
IMAGE_TAG="rational-ai-gateway:0.3.0"
FRONTEND_IMAGE="rational-ai-frontend:local"
KIND_CLUSTER="rational-ai-poc"
K8S_NAMESPACE="default"
K8S_DEPLOYMENT="rational-ai-stack-backend"
FRONTEND_DEPLOYMENT="rational-ai-stack-frontend"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --target) TARGET_DIR="$2"; shift 2 ;;
    --image) IMAGE_TAG="$2"; shift 2 ;;
    --kind-cluster) KIND_CLUSTER="$2"; shift 2 ;;
    --namespace) K8S_NAMESPACE="$2"; shift 2 ;;
    --deployment) K8S_DEPLOYMENT="$2"; shift 2 ;;
    --frontend-deployment) FRONTEND_DEPLOYMENT="$2"; shift 2 ;;
    *) echo "Unknown argument: $1"; exit 1 ;;
  esac
done

if [[ -z "$TARGET_DIR" || ! -d "$TARGET_DIR" ]]; then
  echo "ERROR: Please pass your V1 repository path via --target /path/to/rational-ai-kind-k8s-fullstack-poc"
  exit 1
fi

for cmd in kind kubectl docker; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "ERROR: Required command '$cmd' is not installed or not in PATH."
    exit 1
  fi
done

if ! kind get clusters | grep -Fxq "$KIND_CLUSTER"; then
  echo "ERROR: Kind cluster '$KIND_CLUSTER' does not exist."
  echo "Available Kind clusters:"
  kind get clusters
  echo "Use --kind-cluster with an existing cluster name (for this project: rational-ai-poc)."
  exit 1
fi

KUBE_CONTEXT="kind-${KIND_CLUSTER}"
if ! kubectl config get-contexts -o name | grep -Fxq "$KUBE_CONTEXT"; then
  echo "ERROR: Kubernetes context '$KUBE_CONTEXT' is not configured."
  exit 1
fi

if [[ -f "$TARGET_DIR/pom.xml" ]]; then
  BACKEND_DIR="$TARGET_DIR"
  REPO_ROOT="$(dirname "$TARGET_DIR")"
elif [[ -f "$TARGET_DIR/backend/pom.xml" ]]; then
  BACKEND_DIR="$TARGET_DIR/backend"
  REPO_ROOT="$TARGET_DIR"
else
  echo "ERROR: Could not locate pom.xml in $TARGET_DIR or $TARGET_DIR/backend"
  exit 1
fi

if [[ -d "$REPO_ROOT/frontend/src" && -f "$REPO_ROOT/frontend/package.json" ]]; then
  FRONTEND_DIR="$REPO_ROOT/frontend"
elif [[ -d "$TARGET_DIR/src" && -f "$TARGET_DIR/package.json" ]]; then
  FRONTEND_DIR="$TARGET_DIR"
else
  echo "ERROR: Could not locate a frontend package.json and src directory under $REPO_ROOT/frontend or $TARGET_DIR"
  exit 1
fi

APP_CONFIG="$BACKEND_DIR/src/main/resources/application.yml"
if [[ ! -f "$APP_CONFIG" ]]; then
  echo "ERROR: Could not locate Spring configuration at $APP_CONFIG"
  exit 1
fi

if ! kubectl --context "$KUBE_CONTEXT" -n "$K8S_NAMESPACE" get deployment "$K8S_DEPLOYMENT" >/dev/null; then
  echo "ERROR: Deployment '$K8S_DEPLOYMENT' was not found in namespace '$K8S_NAMESPACE' on context '$KUBE_CONTEXT'."
  exit 1
fi

if ! kubectl --context "$KUBE_CONTEXT" -n "$K8S_NAMESPACE" get deployment "$FRONTEND_DEPLOYMENT" >/dev/null; then
  echo "ERROR: Frontend deployment '$FRONTEND_DEPLOYMENT' was not found in namespace '$K8S_NAMESPACE' on context '$KUBE_CONTEXT'."
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKUP_DIR="${TARGET_DIR}_backup_$(date +%Y%m%d_%H%M%S)"

echo "==> [1/6] Backing up V1 repository to $BACKUP_DIR..."
cp -R "$TARGET_DIR" "$BACKUP_DIR"

echo "==> [2/6] Patching pom.xml with Spring Security, OAuth2 Resource Server & Flyway PostgreSQL..."
python3 "$SCRIPT_DIR/patch_pom.py" "$BACKEND_DIR/pom.xml"

echo "==> [3/6] Installing PostgreSQL Flyway V2 migration..."
mkdir -p "$BACKEND_DIR/src/main/resources/db/migration"
cp -R "$SCRIPT_DIR/db/migration/"* "$BACKEND_DIR/src/main/resources/db/migration/"
python3 - "$APP_CONFIG" <<'PY'
import re
import sys
from pathlib import Path

config_path = Path(sys.argv[1])
config = config_path.read_text(encoding="utf-8")

if re.search(r"(?m)^\s*baseline-on-migrate\s*:", config):
    print("Flyway baseline-on-migrate is already configured")
else:
    spring = re.search(r"(?m)^spring:[ \t]*$", config)
    if spring is None:
        raise SystemExit(f"ERROR: Could not find the root spring section in {config_path}")

    flyway = re.search(r"(?m)^  flyway:[ \t]*$", config)
    if flyway is not None:
        insertion = flyway.end()
        config = config[:insertion] + "\n    baseline-on-migrate: true" + config[insertion:]
    else:
        insertion = spring.end()
        config = config[:insertion] + "\n  flyway:\n    baseline-on-migrate: true" + config[insertion:]

    config_path.write_text(config, encoding="utf-8")
    print("Enabled Flyway baseline-on-migrate for the existing database")
PY

echo "==> [4/6] Installing com.rationalai Java 21 Security, User & Audit classes..."
mkdir -p "$BACKEND_DIR/src/main/java/com/rationalai"
cp -R "$SCRIPT_DIR/backend/src/main/java/com/rationalai/"* "$BACKEND_DIR/src/main/java/com/rationalai/"

echo "==> [5/6] Installing React V2 Multi-User screens..."
cp -R "$SCRIPT_DIR/frontend/src/"* "$FRONTEND_DIR/src/"
cp "$SCRIPT_DIR/frontend/index.html" "$FRONTEND_DIR/index.html"
cp "$SCRIPT_DIR/frontend/Dockerfile" "$FRONTEND_DIR/Dockerfile"
cp "$SCRIPT_DIR/frontend/tailwind.config.js" "$FRONTEND_DIR/tailwind.config.js"
cp "$SCRIPT_DIR/frontend/postcss.config.js" "$FRONTEND_DIR/postcss.config.js"

echo "==> [6/6] Building image, loading into Kind cluster '$KIND_CLUSTER', and rolling out..."
(cd "$FRONTEND_DIR" && npm install --save-dev tailwindcss@3.4.17 postcss autoprefixer && npm install mermaid && npm run build)
mkdir -p "$BACKEND_DIR/src/main/resources/static"
cp -R "$FRONTEND_DIR/dist/"* "$BACKEND_DIR/src/main/resources/static/"

cd "$BACKEND_DIR"
if [[ ! -f "Dockerfile" ]]; then
  (mvn -B clean package -DskipTests || ./mvnw -B clean package -DskipTests)
  cat <<'EOF' > Dockerfile
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY target/*.jar app.jar
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
EOF
fi

docker build -t "$IMAGE_TAG" .
kind load docker-image "$IMAGE_TAG" --name "$KIND_CLUSTER"
kubectl --context "$KUBE_CONTEXT" -n "$K8S_NAMESPACE" set image deployment/"$K8S_DEPLOYMENT" "*=$IMAGE_TAG"
kubectl --context "$KUBE_CONTEXT" -n "$K8S_NAMESPACE" rollout restart deployment/"$K8S_DEPLOYMENT"
kubectl --context "$KUBE_CONTEXT" -n "$K8S_NAMESPACE" rollout status deployment/"$K8S_DEPLOYMENT"

docker build -t "$FRONTEND_IMAGE" "$FRONTEND_DIR"
kind load docker-image "$FRONTEND_IMAGE" --name "$KIND_CLUSTER"
kubectl --context "$KUBE_CONTEXT" -n "$K8S_NAMESPACE" set image deployment/"$FRONTEND_DEPLOYMENT" "frontend=$FRONTEND_IMAGE"
kubectl --context "$KUBE_CONTEXT" -n "$K8S_NAMESPACE" rollout restart deployment/"$FRONTEND_DEPLOYMENT"
kubectl --context "$KUBE_CONTEXT" -n "$K8S_NAMESPACE" rollout status deployment/"$FRONTEND_DEPLOYMENT"

echo "==> Rational AI Gateway V2 Multi-User upgrade rolled out to Kind cluster '$KIND_CLUSTER'!"
