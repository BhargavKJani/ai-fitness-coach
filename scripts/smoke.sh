#!/usr/bin/env bash
# Post-deploy smoke test: pages load, /api/status answers, and production has payments + AI on.
# usage: scripts/smoke.sh <site-url> [environment]
set -euo pipefail
URL="${1%/}"
ENVIRONMENT="${2:-production}"
fail=0
check() {
  local path="$1" want="${2:-200}"
  local code
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 -L "$URL$path")
  if [ "$code" = "$want" ]; then echo "✓ $path → $code"; else echo "✗ $path → $code (want $want)"; fail=1; fi
}
echo "Smoke testing $URL ($ENVIRONMENT)"
for p in $(cat .github/smoke-paths 2>/dev/null || echo "/"); do check "$p"; done
check /this-page-does-not-exist 404
status=$(curl -s --max-time 20 "$URL/api/status" || true)
echo "status: $status"
echo "$status" | grep -q '"billing"' || { echo "✗ /api/status did not return JSON"; fail=1; }
# Production must actually sell: payments and Claude switched on.
if [[ "$ENVIRONMENT" == *roduction* ]]; then
  echo "$status" | grep -q '"billing":true' || { echo "✗ payments are OFF in production (check Supabase/Razorpay env vars)"; fail=1; }
  echo "$status" | grep -q '"ai":true' || { echo "✗ Claude AI is OFF in production (check ANTHROPIC_API_KEY)"; fail=1; }
fi
exit $fail
