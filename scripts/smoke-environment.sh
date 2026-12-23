#!/usr/bin/env bash
# Run only against an isolated, disposable local development environment.
set -euo pipefail
tmp=$(mktemp -d)
api= web= worker= driver=
cleanup() {
  for pid in "$api" "$web" "$worker" "$driver"; do
    if [[ -n "$pid" ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi
  done
  if [[ ${1:-0} != 0 ]]; then
    for log in "$tmp"/*.log; do [[ -f "$log" ]] && { echo "--- $(basename "$log")"; tail -50 "$log"; }; done
  fi
  rm -rf "$tmp"
}
trap 'cleanup $?' EXIT
wait_http() {
  for i in {1..80}; do if curl --fail --silent "$1" >/dev/null; then return; fi; sleep .25; done
  echo "Timed out: $1" >&2; return 1
}
node --env-file=.env --import tsx apps/api/src/main.ts > "$tmp/api.log" 2>&1 & api=$!
node node_modules/vite/bin/vite.js --host 127.0.0.1 > "$tmp/web.log" 2>&1 & web=$!
node --env-file=.env --import tsx apps/worker/src/main.ts > "$tmp/worker.log" 2>&1 & worker=$!
driver_bin=$(command -v chromedriver || true)
if [[ -z "$driver_bin" ]]; then driver_bin="${CHROMEWEBDRIVER:?ChromeDriver not installed}/chromedriver"; fi
"$driver_bin" --version
google-chrome --version
"$driver_bin" --port=9515 --allowed-ips=127.0.0.1 > "$tmp/driver.log" 2>&1 & driver=$!
wait_http http://127.0.0.1:3001/api/health
wait_http http://127.0.0.1:5173/
for i in {1..80}; do grep -q 'Worker ready' "$tmp/worker.log" && break; kill -0 "$worker"; sleep .25; done
grep 'Worker ready' "$tmp/worker.log"
node scripts/browser-smoke.mjs
kill -TERM "$api"; wait "$api"; api=
node scripts/browser-smoke.mjs unavailable
for viewport in game-desktop game-mobile; do
  APP_ENV=test node --env-file=.env --import tsx packages/test-support/src/browser-server.ts > "$tmp/$viewport.log" 2>&1 & api=$!
  wait_http http://127.0.0.1:3001/api/health
  BROWSER_FIXTURE_PID="$api" node scripts/browser-smoke.mjs "$viewport"
  kill -TERM "$api"; wait "$api"; api=
done
node --import tsx scripts/staging-login-smoke.mjs
kill -TERM "$worker"; wait "$worker"; worker=
echo 'PASS: API/worker graceful shutdown; browser health and failure state.'
