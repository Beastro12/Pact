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

step "secret scan (no keys in the repo)"
node scripts/secret-scan.mjs

step "typecheck"
npm run typecheck

step "lint"
npm run lint

step "actionlint (workflows)"
if command -v actionlint >/dev/null 2>&1; then
  actionlint
else
  echo "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!"
  echo "!!! SKIPPED: install actionlint (pip install actionlint-py==1.7.12.25)   !!!"
  echo "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!"
fi

step "unit"
npm run test:unit

step "Finnish aliases (Kotus + Voikko)"
if command -v python3 >/dev/null 2>&1 && python3 -c "import libvoikko; libvoikko.Voikko('fi')" >/dev/null 2>&1 && [ -f /usr/share/dict/american-english ]; then
  PYTHONDONTWRITEBYTECODE=1 python3 scripts/check-aliases.py
else
  echo "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!"
  echo "!!! SKIPPED — install voikko-fi python3-libvoikko wamerican (alias check) !!!"
  echo "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!"
fi

step "build (app)"
npm run build

step "static check: no network URLs in dist (incl. the service worker)"
npm run check:urls

# E2E only serves what is built above (no rebuild), so the bytes tested are the bytes uploaded (dist/).
step "e2e (webkit)"
npm run test:e2e

echo
echo "=== gate: PASS ==="
