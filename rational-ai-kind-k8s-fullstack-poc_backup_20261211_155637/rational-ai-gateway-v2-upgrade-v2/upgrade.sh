#!/usr/bin/env bash
set -euo pipefail

TARGET_DIR=""
IMAGE_TAG="rational-ai-gateway:0.3.0"
KIND_CLUSTER="kind"
K8S_NAMESPACE="default"
K8S_DEPLOYMENT="rational-ai-stack-backend"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --target) TARGET_DIR="$2"; shift 2 ;;
    --image) IMAGE_TAG="$2"; shift 2 ;;
    --kind-cluster) KIND_CLUSTER="$2"; shift 2 ;;
    --namespace) K8S_NAMESPACE="$2"; shift 2 ;;
    --deployment) K8S_DEPLOYMENT="$2"; shift 2 ;;
    *) echo "Unknown argument: $1"; exit 1 ;;
  esac
done

if [[ -z "$TARGET_DIR" || ! -d "$TARGET_DIR" ]]; then
  echo "ERROR: Please pass your V1 repository path via --target /path/to/rational-ai-kind-k8s-fullstack-poc"
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKUP_DIR="${TARGET_DIR}_backup_$(date +%Y%m%d_%H%M%S)"

echo "==> [1/6] Backing up V1 repository to $BACKUP_DIR..."
cp -R "$TARGET_DIR" "$BACKUP_DIR"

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

echo "==> [2/6] Patching pom.xml with Spring Security, OAuth2 Resource Server & Flyway PostgreSQL..."
python3 - "$BACKEND_DIR/pom.xml" <<'PYEOF'
import sys

pom_path = sys.argv[1]
with open(pom_path, "r", encoding="utf-8") as f:
    xml = f.read()

deps = [
    ("spring-boot-starter-security", "        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-security</artifactId>
        </dependency>"),
    ("spring-boot-starter-oauth2-resource-server", "        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-oauth2-resource-server</artifactId>
        </dependency>"),
    ("flyway-core", "        <dependency>
            <groupId>org.flywaydb</groupId>
            <artifactId>flyway-core</artifactId>
        </dependency>"),
    ("flyway-database-postgresql", "        <dependency>
            <groupId>org.flywaydb</groupId>
            <artifactId>flyway-database-postgresql</artifactId>
        </dependency>"),
]

additions = [snippet for artifact, snippet in deps if artifact not in xml]

if additions:
    replacement = chr(10).join(additions) + chr(10) + "    </dependencies>"
    xml = xml.replace("    </dependencies>", replacement, 1)
    with open(pom_path, "w", encoding="utf-8") as f:
        f.write(xml)
    print("Injected missing multi-user dependencies into pom.xml")
else:
    print("All required dependencies already present in pom.xml")
PYEOF

echo "==> [3/6] Installing PostgreSQL Flyway V2 migration..."
mkdir -p "$BACKEND_DIR/src/main/resources/db/migration"
cp -R "$SCRIPT_DIR/db/migration/"* "$BACKEND_DIR/src/main/resources/db/migration/"

echo "==> [4/6] Installing com.rationalai Java 21 Security, User & Audit classes..."
mkdir -p "$BACKEND_DIR/src/main/java/com/rationalai"
cp -R "$SCRIPT_DIR/backend/src/main/java/com/rationalai/"* "$BACKEND_DIR/src/main/java/com/rationalai/"

echo "==> [5/6] Installing React V2 Multi-User screens..."
FRONTEND_DIR=""
if [[ -d "$REPO_ROOT/frontend/src" ]]; then
  FRONTEND_DIR="$REPO_ROOT/frontend"
  cp -R "$SCRIPT_DIR/frontend/src/"* "$FRONTEND_DIR/src/"
elif [[ -d "$TARGET_DIR/src" && -f "$TARGET_DIR/package.json" ]]; then
  FRONTEND_DIR="$TARGET_DIR"
  cp -R "$SCRIPT_DIR/frontend/src/"* "$FRONTEND_DIR/src/"
fi

echo "==> [6/6] Building image, loading into Kind cluster '$KIND_CLUSTER', and rolling out..."
if [[ -n "$FRONTEND_DIR" && -f "$FRONTEND_DIR/package.json" ]]; then
  (cd "$FRONTEND_DIR" && npm install && npm run build)
  mkdir -p "$BACKEND_DIR/src/main/resources/static"
  cp -R "$FRONTEND_DIR/dist/"* "$BACKEND_DIR/src/main/resources/static/"
fi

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
kubectl -n "$K8S_NAMESPACE" set image deployment/"$K8S_DEPLOYMENT" "*=$IMAGE_TAG"
kubectl -n "$K8S_NAMESPACE" rollout restart deployment/"$K8S_DEPLOYMENT"
kubectl -n "$K8S_NAMESPACE" rollout status deployment/"$K8S_DEPLOYMENT"

echo "==> Rational AI Gateway V2 Multi-User upgrade rolled out to Kind cluster '$KIND_CLUSTER'!"
