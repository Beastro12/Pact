#!/usr/bin/env bash
# Pact gate: typecheck, lint, unit, build, E2E (WebKit). Stops on the first failure.
set -euo pipefail
cd "$(dirname "$0")/.."
# A free port for this run's E2E server, so parallel gates (other worktrees, reviewers) can't collide.
export PACT_E2E_PORT="${PACT_E2E_PORT:-$(node -e "const s=require('net').createServer();s.listen(0,'127.0.0.1',()=>{console.log(s.address().port);s.close()})")}"
echo "E2E port: $PACT_E2E_PORT"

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

step "static check: no network URLs in dist (incl. the service worker)"
npm run check:urls

# E2E only serves what is built above (no rebuild), so the bytes tested are the bytes uploaded (dist/).
step "e2e (webkit)"
npm run test:e2e

echo
echo "=== gate: PASS ==="
