#!/usr/bin/env bash
set -euo pipefail

WITH_E2E=false
for arg in "$@"; do
  case "$arg" in
    --with-e2e)
      WITH_E2E=true
      ;;
    -h|--help)
      echo "Uso: bash scripts/verify-all.sh [--with-e2e]"
      exit 0
      ;;
    *)
      echo "Argumento desconocido: $arg" >&2
      echo "Uso: bash scripts/verify-all.sh [--with-e2e]" >&2
      exit 2
      ;;
  esac
done

echo "==> [1/3] Pruebas unitarias (Jest)"
npm test -- --ci

echo "==> [2/3] Build web SSR (Angular)"
npm run build

echo "==> [3/3] Build cliente Android (Cordova static)"
npm run build:android

if [[ "$WITH_E2E" == "true" ]]; then
  echo "==> [E2E] Pruebas de pantalla (Playwright: desktop y mobile)"
  npm run test:e2e
fi

echo "==> OK: todos los gates solicitados pasaron."
