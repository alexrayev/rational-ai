# Rational-AI Full-Stack Multi-Tenant LLM POC v2 (Windows WSL2 + kind + Helm + Ollama)

This repository delivers the complete **Rational-AI Multi-Tenant Full-Stack POC** on **Windows WSL2 `kind` Kubernetes**, including:
1. **Dynamic Per-Tenant Virtual Key Resolution**: Spring Boot automatically provisions or retrieves each tenant's dedicated LiteLLM virtual API key from PostgreSQL (`tenant_llm_keys` table with RLS) and forwards it to LiteLLM so budgets (`max_budget`) and rate limits (`rpm_limit`) are enforced strictly per tenant.
2. **End-to-End Token Streaming (SSE)**: Real-time Server-Sent Events streaming from local **Ollama (`qwen2.5:14b-instruct`)** -> **LiteLLM Proxy** -> **Spring Boot 3.4 (Java 21 Virtual Threads)** -> **React Tenant Dashboard**.
3. **Persistent Storage (PVCs) for PostgreSQL 17**: Stateful `PersistentVolumeClaim` (`standard` StorageClass in `kind`) preserving RLS-isolated tenant chat history, virtual API keys, and LiteLLM spend tracking across pod restarts.

---

## Architecture Overview

```text
[React SSE Dashboard :3000]
       |  (POST /api/chat/stream + X-Tenant-ID)
       v
[Spring Boot 3.4 Backend :8080] <---> [PostgreSQL 17 + PVC (RLS)]
       |  (Bearer <tenant-virtual-key>)
       v
[LiteLLM Multi-Tenant Proxy :4000]
       |  (http://host.docker.internal:11434)
       v
[Host / WSL2 Ollama: qwen2.5:14b-instruct]
```

---

## 1. Windows WSL2 Prerequisites

1. **Docker Desktop for Windows**:
   - Enable **Use the WSL 2 based engine** (*Settings > General*).
   - Enable WSL integration for your Ubuntu distro (*Settings > Resources > WSL Integration*).
2. **WSL2 CLI Tools**:
   ```bash
   sudo apt-get update && sudo apt-get install -y curl unzip jq
   curl -Lo ./kind https://kind.sigs.k8s.io/dl/latest/kind-linux-amd64 && chmod +x ./kind && sudo mv ./kind /usr/local/bin/kind
   curl -LO "https://dl.k8s.io/release/$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl" && chmod +x kubectl && sudo mv kubectl /usr/local/bin/
   curl https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | bash
   ```

---

## 2. Configure & Start Local Ollama (`qwen2.5:14b-instruct`)

Bind Ollama to `0.0.0.0:11434` so pods inside `kind` can connect via `host.docker.internal:11434`.

### Option A: Ollama on Windows (Recommended for GPU Acceleration)
```powershell
[System.Environment]::SetEnvironmentVariable("OLLAMA_HOST", "0.0.0.0", "User")
# Restart Ollama from the Windows System Tray, then run:
ollama pull qwen2.5:14b-instruct
```

### Option B: Ollama inside WSL2
```bash
OLLAMA_HOST=0.0.0.0 ollama serve &
ollama pull qwen2.5:14b-instruct
```

---

## 3. One-Command Cluster Bootstrap (`deploy-kind.sh`)

Extract into your WSL2 Linux home directory (avoid `/mnt/c` for fast Docker builds):

```bash
mkdir -p ~/projects && cd ~/projects
unzip /mnt/c/Users/<YOUR_WINDOWS_USER>/Downloads/rational-ai-kind-k8s-fullstack-poc-wsl2-v2.zip
cd rational-ai-kind-k8s-fullstack-poc
chmod +x deploy-kind.sh validate.sh
./deploy-kind.sh
```

---

## 4. Validate Dynamic Keys, SSE Streaming, RLS, and PVC Persistence (`validate.sh`)

```bash
./validate.sh
```

`validate.sh` tests:
1. Local Ollama & `qwen2.5:14b-instruct` availability.
2. Kubernetes pods and PostgreSQL `PersistentVolumeClaim` (`Bound` status).
3. Dynamic per-tenant LiteLLM virtual key creation & persistence (`tenant-alpha` vs. `tenant-beta`).
4. Live SSE token streaming (`/api/chat/stream`).
5. PostgreSQL 17 Row-Level Security (RLS) isolation across tenants.
6. Pod restart durability (verifies chat history and tenant virtual keys survive `kubectl rollout restart deployment/rational-ai-stack-postgres`).
