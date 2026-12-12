#!/usr/bin/env bash
set -euo pipefail

CLUSTER_NAME="rational-ai-poc"
RELEASE_NAME="rational-ai-stack"
MODEL_NAME="qwen2.5:14b-instruct"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "=== 1. Checking WSL2 Prerequisites ==="
for cmd in kind kubectl helm docker curl; do
  if ! command -v "$cmd" &> /dev/null; then
    echo "Error: '$cmd' is not installed or not in PATH inside WSL2."
    exit 1
  fi
done

if ! docker info &> /dev/null; then
  echo "Error: Docker daemon is not reachable. Ensure Docker Desktop (WSL2 backend) is running."
  exit 1
fi

echo "=== 2. Verifying Local Ollama & Model ($MODEL_NAME) ==="
OLLAMA_URL="http://localhost:11434"
if ! curl -sf "${OLLAMA_URL}/api/tags" > /dev/null; then
  echo "Error: Ollama is not responding at ${OLLAMA_URL}."
  echo "On Windows: set OLLAMA_HOST=0.0.0.0 and restart Ollama."
  echo "In WSL2: run 'OLLAMA_HOST=0.0.0.0 ollama serve'."
  exit 1
fi

if ! curl -sf "${OLLAMA_URL}/api/tags" | grep -q "${MODEL_NAME}"; then
  if command -v ollama &> /dev/null; then
    echo "Pulling ${MODEL_NAME}..."
    ollama pull "${MODEL_NAME}"
  else
    echo "Error: Model '${MODEL_NAME}' not found. Run 'ollama pull ${MODEL_NAME}' first."
    exit 1
  fi
fi

echo "=== 3. Creating kind Cluster ($CLUSTER_NAME) ==="
if ! kind get clusters | grep -q "^${CLUSTER_NAME}$"; then
  cat <<EOF | kind create cluster --name "$CLUSTER_NAME" --config=-
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
  - role: control-plane
    extraPortMappings:
      - containerPort: 30000
        hostPort: 3000
        protocol: TCP
      - containerPort: 30080
        hostPort: 8081
        protocol: TCP
      - containerPort: 30400
        hostPort: 4000
        protocol: TCP
EOF
else
  echo "Cluster '${CLUSTER_NAME}' already exists. Reusing."
fi

echo "=== 4. Building Full-Stack Docker Images in WSL2 ==="
docker build -t rational-ai-backend:local "${SCRIPT_DIR}/backend"
docker build -t rational-ai-frontend:local "${SCRIPT_DIR}/frontend"

echo "=== 5. Loading Images into kind Cluster ==="
kind load docker-image rational-ai-backend:local --name "$CLUSTER_NAME"
kind load docker-image rational-ai-frontend:local --name "$CLUSTER_NAME"

echo "=== 6. Deploying Unified Helm Chart with PVC ($RELEASE_NAME) ==="
helm upgrade --install "$RELEASE_NAME" "${SCRIPT_DIR}/charts/rational-ai-stack" \
  --kube-context "kind-${CLUSTER_NAME}" \
  --wait \
  --timeout 6m

echo ""
echo "=========================================================="
echo " Rational-AI Full-Stack v2 is LIVE on Windows WSL2!"
echo "=========================================================="
echo " React SSE Console      : http://localhost:3000"
echo " Spring Boot Backend    : http://localhost:8081"
echo " LiteLLM Proxy Gateway  : http://localhost:4000"
echo " Local Ollama Target    : http://host.docker.internal:11434 ($MODEL_NAME)"
echo " PostgreSQL Persistence : PVC rational-ai-stack-pg-pvc (Bound)"
echo ""
echo "Next step: Run ./validate.sh to verify dynamic tenant keys, SSE streaming, RLS, and PVC persistence."
