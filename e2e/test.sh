#!/bin/bash
# Exporta la app a web, la sirve y corre todos los recorridos. Uso: bash e2e/test.sh [recorrido...]
set -e
cd "$(dirname "$0")/.."
OUTDIR=${WEB_OUT:-/tmp/fl-e2e-web}
if [ -z "$SKIP_EXPORT" ]; then rm -rf "$OUTDIR"; npx expo export --platform web --output-dir "$OUTDIR" >/dev/null 2>&1; fi
python3 -m http.server 8099 --directory "$OUTDIR" >/dev/null 2>&1 &
SRV=$!
trap "kill $SRV" EXIT
sleep 1
python3 e2e/run.py "$@"
