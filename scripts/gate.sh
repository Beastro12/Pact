#!/usr/bin/env bash
# Pact gate: typecheck, lint, unit, build, E2E (WebKit). Stops on the first failure.
set -euo pipefail
cd "$(dirname "$0")/.."
# A free port for this run's E2E server, so parallel gates (other worktrees, reviewers) can't collide.
free_port() { node -e "const s=require('net').createServer();s.listen(0,'127.0.0.1',()=>{console.log(s.address().port);s.close()})"; }
export PACT_E2E_PORT="${PACT_E2E_PORT:-$(free_port)}"
# Phase 5: the push build (dist-push) and the stub reminder server each get their own port.
export PACT_E2E_PUSH_PORT="${PACT_E2E_PUSH_PORT:-$(free_port)}"
export PACT_STUB_PORT="${PACT_STUB_PORT:-$(free_port)}"
echo "E2E ports: app $PACT_E2E_PORT, push build $PACT_E2E_PUSH_PORT, stub reminder server $PACT_STUB_PORT"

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

# Phase 5: the push sender (worker/) has its own package.json. No Cloudflare account, token or network call to Cloudflare:
# only the npm registry (like `npm ci` above). Nothing is deployed from here.
step "worker (typecheck + unit)"
npm ci --prefix worker --no-audit --no-fund
npm --prefix worker run typecheck
npm --prefix worker test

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

# Phase 5: the same app built with the reminder server pointed at the local stub (E2E only; never deployed).
step "build (app with a reminder server, for the push E2E)"
npm run build:push

step "static check: no network URLs in dist (incl. the service worker)"
npm run check:urls
# dist-push may contain exactly one extra origin: the stub, in the app bundle and the CSP tag. Nowhere else.
VITE_PUSH_ORIGIN="http://127.0.0.1:$PACT_STUB_PORT" node scripts/check-no-urls.mjs dist-push

# E2E only serves what is built above (no rebuild), so the bytes tested are the bytes uploaded (dist/).
step "e2e (webkit)"
npm run test:e2e

echo
echo "=== gate: PASS ==="
