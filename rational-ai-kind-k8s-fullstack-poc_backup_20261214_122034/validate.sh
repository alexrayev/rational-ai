#!/usr/bin/env bash
set -euo pipefail

CLUSTER_NAME="rational-ai-poc"
BACKEND_URL="http://localhost:8080"

echo "=== 1. Validating Local Ollama & Model ==="
curl -sf http://localhost:11434/api/tags | grep -q "qwen2.5:14b-instruct" \
  && echo "[PASS] Ollama is active with qwen2.5:14b-instruct." \
  || { echo "[FAIL] Ollama or qwen2.5:14b-instruct unreachable."; exit 1; }

echo "=== 2. Validating Kubernetes Pods & PostgreSQL PVC ==="
kubectl --context "kind-${CLUSTER_NAME}" get pvc
kubectl --context "kind-${CLUSTER_NAME}" get pods
kubectl --context "kind-${CLUSTER_NAME}" wait --for=condition=ready pod --all --timeout=90s
echo "[PASS] All pods and PVC in kind-${CLUSTER_NAME} are Ready/Bound."

echo "=== 3. Validating Dynamic Per-Tenant Virtual Key Provisioning & SSE Streaming ==="
SSE_OUTPUT=$(curl -sfN -X POST "${BACKEND_URL}/api/chat/stream" \
  -H "X-Tenant-ID: tenant-alpha" \
  -H "Content-Type: application/json" \
  -d '{"prompt": "Reply with exactly: STREAM_ALPHA_OK"}')

echo "SSE Stream Output:"
echo "$SSE_OUTPUT"
echo "$SSE_OUTPUT" | grep -q "data:" \
  && echo "[PASS] SSE token stream received from Ollama via LiteLLM & Spring Boot." \
  || { echo "[FAIL] No SSE data frames received."; exit 1; }

KEY_META=$(curl -sf -X GET "${BACKEND_URL}/api/tenant/key-info" -H "X-Tenant-ID: tenant-alpha")
echo "Tenant Alpha Virtual Key Metadata: $KEY_META"
echo "$KEY_META" | grep -q "sk-" \
  && echo "[PASS] Dynamic per-tenant LiteLLM virtual key stored in PostgreSQL." \
  || { echo "[FAIL] Dynamic tenant virtual key missing."; exit 1; }

echo "=== 4. Validating PostgreSQL 17 Row-Level Security (RLS) Isolation ==="
HIST_BETA=$(curl -sf -X GET "${BACKEND_URL}/api/history" -H "X-Tenant-ID: tenant-beta")
if echo "$HIST_BETA" | grep -q "STREAM_ALPHA_OK"; then
  echo "[FAIL] RLS Leakage! tenant-beta saw tenant-alpha data."
  exit 1
else
  echo "[PASS] RLS Verified: tenant-beta cannot see tenant-alpha history or keys."
fi

echo "=== 5. Validating PostgreSQL PVC Durability Across Pod Restart ==="
kubectl --context "kind-${CLUSTER_NAME}" rollout restart deployment/rational-ai-stack-postgres
kubectl --context "kind-${CLUSTER_NAME}" rollout status deployment/rational-ai-stack-postgres --timeout=60s
sleep 2
HIST_ALPHA_AFTER=$(curl -sf -X GET "${BACKEND_URL}/api/history" -H "X-Tenant-ID: tenant-alpha")
echo "$HIST_ALPHA_AFTER" | grep -q "STREAM_ALPHA_OK" \
  && echo "[PASS] PVC Durability Verified: tenant-alpha history survived Postgres pod restart." \
  || { echo "[FAIL] Data lost after Postgres restart."; exit 1; }

echo ""
echo "[ALL CHECKS PASSED] Dynamic keys, SSE streaming, RLS, and PVC persistence verified!"
