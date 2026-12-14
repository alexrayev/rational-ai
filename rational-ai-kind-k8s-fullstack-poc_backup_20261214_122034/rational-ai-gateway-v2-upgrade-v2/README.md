# Rational AI Gateway — V2 Multi-User Upgrade Bundle (`com.rationalai:rational-ai-gateway`)

Fixed inline Python heredoc escaping in `upgrade.sh` and configured for your exact repo layout (`/home/reyev/rational-ai/rational-ai-kind-k8s-fullstack-poc`) and Kind deployment (`rational-ai-stack-backend`).

## Single-Command Upgrade
```bash
unzip rational-ai-gateway-v2-upgrade-v2.zip && cd rational-ai-gateway-v2-upgrade-v2 && chmod +x upgrade.sh && ./upgrade.sh --target /home/reyev/rational-ai/rational-ai-kind-k8s-fullstack-poc --kind-cluster kind --namespace default --deployment rational-ai-stack-backend
```
