# Rational AI Gateway — V2 Multi-User Upgrade Bundle (`com.rationalai:rational-ai-gateway`)

Uses a standalone `patch_pom.py` helper script and targets `/home/reyev/rational-ai/rational-ai-kind-k8s-fullstack-poc` and Kind deployments `rational-ai-stack-backend` and `rational-ai-stack-frontend` on the `rational-ai-poc` cluster.
The upgrade installs Flyway migrations V2/V3, rebuilds and rolls out both backend and frontend, and connects lifecycle views to authenticated Java APIs. Open `http://localhost:3000` and sign in with a workspace account. Project state is stored in PostgreSQL; phase runs use the configured LiteLLM gateway. Use the sidebar's **Users & Roles** item for workspace membership and **Team & Roles** for generated project roles.

## Single-Command Upgrade
```bash
unzip rational-ai-gateway-v2-upgrade-v3.zip && cd rational-ai-gateway-v2-upgrade-v3 && chmod +x upgrade.sh && ./upgrade.sh --target /home/reyev/rational-ai/rational-ai-kind-k8s-fullstack-poc --kind-cluster rational-ai-poc --namespace default --deployment rational-ai-stack-backend
```
