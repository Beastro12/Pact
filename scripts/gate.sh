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

step "assemble Pages site (app at root, spike under spike/)"
npm run build:site

step "static check: no network URLs in dist, dist-spike and site (incl. service workers)"
npm run check:urls

# E2E only serves what is built above (no rebuild), so the bytes tested are the bytes uploaded.
step "e2e (webkit)"
npm run test:e2e

echo
echo "=== gate: PASS ==="
