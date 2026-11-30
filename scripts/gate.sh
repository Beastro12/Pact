#!/usr/bin/env bash
# Pact gate: typecheck, lint, unit, build, E2E (WebKit). Stops on the first failure.
set -euo pipefail
cd "$(dirname "$0")/.."

step() {
  echo
  echo "=== gate: $1 ==="
}

step "typecheck"
npm run typecheck

step "lint"
npm run lint

step "unit"
npm run test:unit

step "build (app)"
npm run build

step "build (spike)"
npm run build:spike

step "static check: no http(s) URLs in built spike (incl. service worker)"
npm run check:urls

step "e2e (webkit)"
npm run test:e2e

echo
echo "=== gate: PASS ==="
