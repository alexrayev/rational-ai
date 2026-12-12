# Rational AI Gateway — V2 Multi-User Upgrade Bundle (`com.rationalai:rational-ai-gateway`)

Uses a standalone `patch_pom.py` helper script (eliminating bash heredoc string escaping issues) and targets `/home/reyev/rational-ai/rational-ai-kind-k8s-fullstack-poc` and Kind deployment `rational-ai-stack-backend` on the `rational-ai-poc` cluster.
The upgrade rebuilds and rolls out both backend and frontend. Open `http://localhost:3000` to see the multi-user dashboard; use the sidebar's **Users & Roles** item to open the RBAC screen.

## Single-Command Upgrade
```bash
unzip rational-ai-gateway-v2-upgrade-v3.zip && cd rational-ai-gateway-v2-upgrade-v3 && chmod +x upgrade.sh && ./upgrade.sh --target /home/reyev/rational-ai/rational-ai-kind-k8s-fullstack-poc --kind-cluster rational-ai-poc --namespace default --deployment rational-ai-stack-backend
```
