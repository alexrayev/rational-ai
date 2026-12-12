# Rational AI Gateway — V2 Multi-User Upgrade Bundle (`com.rationalai:rational-ai-gateway`)

Validated and tailored for your actual `pom.xml`:
- **Group / Artifact:** `com.rationalai:rational-ai-gateway` (`0.2.0` -> `0.3.0`)
- **Spring Boot:** `3.4.1`, **Java:** `21` (standard release, no `--enable-preview` needed)
- **Persistence:** `spring-boot-starter-jdbc` + `postgresql` (no JPA required)
- **Security:** Automatically injects `spring-boot-starter-security` and `spring-boot-starter-oauth2-resource-server` + `flyway-core` and `flyway-database-postgresql` into your `pom.xml`
- **Cluster:** Local **Kind** Kubernetes cluster rollout

## Single-Command Upgrade
```bash
unzip rational-ai-gateway-v2-upgrade.zip && cd rational-ai-gateway-v2-upgrade && chmod +x upgrade.sh && ./upgrade.sh --target /path/to/your/rational-ai-gateway --kind-cluster kind --namespace default --deployment rational-ai-gateway
```

## Bootstrap Admin Credentials
- **Email:** `s.jenkins@acme.com`
- **Password:** `ChangeMeNow123!`
