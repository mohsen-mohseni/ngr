#!/usr/bin/env bash
# Regenerates packages/shared/src/api-types.ts from the backend's OpenAPI schema.
# Requires the backend to be running (default http://localhost:8000) and Node.js available.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
API_URL="${API_URL:-http://localhost:8000}"
mkdir -p "$ROOT/packages/shared/src"
npx --yes openapi-typescript@7 "$API_URL/api/openapi.json" -o "$ROOT/packages/shared/src/api-types.ts"
echo "Wrote packages/shared/src/api-types.ts"
