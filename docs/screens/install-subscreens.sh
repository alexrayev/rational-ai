#!/usr/bin/env bash
set -euo pipefail

TARGET_DIR=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --target) TARGET_DIR="$2"; shift 2 ;;
    *) echo "Unknown argument: $1"; exit 1 ;;
  esac
done

if [[ -z "$TARGET_DIR" || ! -d "$TARGET_DIR" ]]; then
  echo "ERROR: Pass your repository path via --target /path/to/rational-ai-kind-k8s-fullstack-poc"
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [[ -d "$TARGET_DIR/frontend/src/pages" ]]; then
  DEST="$TARGET_DIR/frontend/src/pages"
elif [[ -d "$TARGET_DIR/src/pages" ]]; then
  DEST="$TARGET_DIR/src/pages"
else
  mkdir -p "$TARGET_DIR/frontend/src/pages"
  DEST="$TARGET_DIR/frontend/src/pages"
fi

cp -R "$SCRIPT_DIR/frontend/src/pages/"* "$DEST/"
echo "Installed 4 V2 React subscreens into $DEST"
