#!/usr/bin/env bash
# Start a verification instance of Tosti Hero on a free port. Prints RUN=<id> and URL=<url>.
# Each run gets its own state dir, so parallel runs never share a server or a browser profile.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
run="${1:-$(date +%Y%m%d-%H%M%S)-$$}"
dir="$root/.verify/runs/$run"
mkdir -p "$dir" "$root/.verify/evidence/$run"
nohup node "$here/serve.mjs" --run-dir "$dir" > "$dir/server.log" 2>&1 &
echo $! > "$dir/server.pid"
for _ in $(seq 1 50); do
  if grep -q '^READY ' "$dir/server.log" 2>/dev/null; then
    echo "RUN=$run"
    echo "URL=$(sed -n 's/^READY //p' "$dir/server.log")"
    exit 0
  fi
  if ! kill -0 "$(cat "$dir/server.pid")" 2>/dev/null; then break; fi
  sleep 0.1
done
echo "launch.sh: server did not report READY. Log:" >&2
cat "$dir/server.log" >&2
exit 1
