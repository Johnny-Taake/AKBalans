#!/usr/bin/env bash
# Read-only connectivity check before selecting the server-build workflow.
# Run on the VPS: bash /opt/ak_b_web/.github/scripts/check-server-build-network.sh
set -uo pipefail
rounds=${1:-3}
[[ "$rounds" =~ ^([1-9]|10)$ ]] || { echo 'Usage: bash check-server-build-network.sh [rounds: 1-10]' >&2; exit 2; }
for tool in curl git docker timeout mktemp; do
  command -v "$tool" >/dev/null || { echo "Missing command: $tool" >&2; exit 2; }
done
repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
results=$(mktemp -d)
trap 'rm -rf "$results"' EXIT
failed=0
probe() {
  local name=$1
  shift
  if "$@" >/dev/null 2>&1; then
    printf 'OK   %s\n' "$name" > "$results/$name"
  else
    printf 'FAIL %s\n' "$name" > "$results/$name"
  fi
}
for ((round=1; round<=rounds; round++)); do
  printf '\nRound %s/%s — %s\n' "$round" "$rounds" "$(date -Is)"
  probe github-git timeout 20 env GIT_TERMINAL_PROMPT=0 GIT_SSH_COMMAND='ssh -o BatchMode=yes -o ConnectTimeout=5' git -C "$repo" ls-remote origin HEAD &
  for image in node:22-alpine nginx:alpine rust:1.90.0-bookworm debian:bookworm-slim; do
    probe "docker-${image%%:*}" timeout 20 docker manifest inspect "$image" &
  done
  probe npm curl -fLsS --connect-timeout 5 --max-time 15 https://registry.npmjs.org/-/ping &
  probe crates-index curl -fLsS --connect-timeout 5 --max-time 15 https://index.crates.io/config.json &
  probe crates-download curl -fLsS --connect-timeout 5 --max-time 15 https://static.crates.io/crates/serde/serde-1.0.228.crate &
  probe debian-packages curl -fLsS --connect-timeout 5 --max-time 15 http://deb.debian.org/debian/dists/bookworm/InRelease &
  wait
  for result in "$results"/*; do
    cat "$result"
    if [[ $(<"$result") == FAIL* ]]; then failed=$((failed+1)); fi
  done
  if ((round < rounds)); then sleep 2; fi
 done
if ((failed)); then
  printf '\nNOT READY: %s failed checks. Keep DEPLOY_MODE=runner.\n' "$failed"
  exit 1
fi
printf '\nBasic connectivity passed all %s rounds.\n' "$rounds"
printf 'Image layer downloads and a full build are not tested. Before switching, run on the VPS:\n'
printf '  cd /opt/ak_b_web && docker compose build frontend backend\n'
printf 'This builds images but does not restart containers. Allow enough free disk space.\n'
printf '\nAfter a successful build, select the automatic workflow from your development machine:\n'
printf '  gh variable set DEPLOY_MODE --body server --repo Johnny-Taake/AKBalans\n'
printf 'To make runner builds primary again:\n'
printf '  gh variable set DEPLOY_MODE --body runner --repo Johnny-Taake/AKBalans\n'
printf 'Both workflows also support manual Run workflow. This script changes no configuration.\n'
