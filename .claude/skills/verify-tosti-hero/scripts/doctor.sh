#!/usr/bin/env bash
# Read-only: is this verification instance worth driving? Exit 0 only if every check passes.
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
run="${1:?usage: doctor.sh <RUN>}"
dir="$root/.verify/runs/$run"
fail=0
check() { if eval "$2" >/dev/null 2>&1; then echo "ok   $1"; else echo "FAIL $1"; fail=1; fi; }

check "node >= 22 (global WebSocket)" "node -e 'process.exit(typeof WebSocket===\"function\"?0:1)'"
check "Chrome present ($(node "$here/drive.mjs" --which-chrome 2>/dev/null || echo none))" "node \"$here/drive.mjs\" --which-chrome"
check "run state exists ($dir/server.json)" "test -f '$dir/server.json'"
if [ -f "$dir/server.json" ]; then
  pid=$(node -p "require('$dir/server.json').pid"); port=$(node -p "require('$dir/server.json').port"); url="http://127.0.0.1:$port"
  check "server pid $pid alive and is our serve.mjs" "ps -p $pid -o command= | grep -q 'verify-tosti-hero/scripts/serve.mjs'"
  check "port $port is owned by pid $pid" "lsof -nP -iTCP:$port -sTCP:LISTEN -t | grep -qx $pid"
  headers=$(curl -fsS -D - -o /dev/null "$url/" 2>/dev/null | tr -d '\r'); body=$(curl -fsS "$url/" 2>/dev/null)
  check "serves this checkout ($root)" "grep -qx 'X-Verify-Root: $root' <<<\"\$headers\""
  check "game page has its title" "grep -q '<title>Tosti Hero' <<<\"\$body\""
  check "CSP header present on / (from vercel.json)" "grep -qi '^content-security-policy:' <<<\"\$headers\""
  check "self-hosted Three.js resolves (200)" "test \"\$(curl -s -o /dev/null -w '%{http_code}' '$url/lib/three.min.js')\" = 200"
  check "a self-hosted font resolves (200)" "test \"\$(curl -s -o /dev/null -w '%{http_code}' '$url/fonts/nunito-800.woff2')\" = 200"
  echo "URL=$url"
fi
exit $fail
