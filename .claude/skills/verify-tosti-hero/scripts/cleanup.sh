#!/usr/bin/env bash
# Stop what a verification run started (its server and any Chrome it left), then remove its scratch state.
# Never kills by process name: only pids recorded in the run dir, and only after checking their command line.
# Evidence in .verify/evidence/<RUN>/ is kept.
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
[ "${1:-}" = "--all" ] && runs=$(ls "$root/.verify/runs" 2>/dev/null) || runs="${1:?usage: cleanup.sh <RUN>|--all}"
for run in $runs; do
  dir="$root/.verify/runs/$run"
  [ -d "$dir" ] || { echo "no run dir for $run"; continue; }
  if [ -f "$dir/server.pid" ]; then
    pid=$(cat "$dir/server.pid")
    if ps -p "$pid" -o command= 2>/dev/null | grep -q "serve.mjs --run-dir $dir"; then kill "$pid" && echo "stopped server $pid"; fi
  fi
  if [ -f "$dir/chrome.pids" ]; then
    while read -r pid profile; do
      [ -n "$pid" ] || continue
      if ps -p "$pid" -o command= 2>/dev/null | grep -qF -- "--user-data-dir=$profile"; then kill "$pid" && echo "stopped chrome $pid"; fi
    done < "$dir/chrome.pids"
  fi
  rm -rf "$dir"
  echo "removed $dir (evidence kept in $root/.verify/evidence/$run)"
done
