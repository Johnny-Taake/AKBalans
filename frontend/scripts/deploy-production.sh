#!/usr/bin/env bash
# Install an uploaded release without requiring outbound network access on the VPS.
set -euo pipefail
revision=${1:?Expected deployment commit}
[[ "$revision" =~ ^[0-9a-f]{40}$ ]] || exit 2
cd /opt/ak_b_web
exec 9>/var/lock/akbalans-deploy.lock
flock -n 9 || { echo 'Another deployment is running' >&2; exit 1; }
release="/opt/ak_b_web/.deploy-input/$revision"
git diff --quiet
git diff --cached --quiet
git bundle verify "$release/source.bundle"
git fetch "$release/source.bundle" HEAD
test "$(git rev-parse FETCH_HEAD)" = "$revision"
cp docker-compose.yaml "$release/previous-compose.yaml"

services=()
declare -A images previous_images
images[frontend]=ak_b_web-frontend:latest
images[backend]=rustlettresmtp:latest
for service in frontend backend; do
  if [ -f "$release/$service.tar.gz" ]; then
    services+=("$service")
    previous_images[$service]=$(docker image inspect "${images[$service]}" --format '{{.Id}}')
    docker tag "${previous_images[$service]}" "${images[$service]%:*}:rollback"
  fi
done

started=false
rollback() {
  status=$?
  trap - ERR
  set +e
  for service in "${services[@]}"; do
    docker tag "${previous_images[$service]}" "${images[$service]}"
  done
  if [ "$started" = true ]; then
    docker compose --project-directory /opt/ak_b_web -p ak_b_web -f "$release/previous-compose.yaml" up -d --no-deps --no-build --pull never "${services[@]}"
  fi
  echo "Deployment failed; previous image tags restored. Successful-deploy marker unchanged." >&2
  exit "$status"
}
trap rollback ERR

for service in "${services[@]}"; do
  echo "Loading $service image"
  gzip -dc "$release/$service.tar.gz" | docker load
done
git merge --ff-only FETCH_HEAD
if [ "${#services[@]}" -gt 0 ]; then
  started=true
  docker compose -f docker-compose.yaml up -d --no-deps --no-build --pull never "${services[@]}"
fi
for endpoint in http://127.0.0.1:5173/ http://127.0.0.1:8080/api/v1/health; do
  ready=false
  for attempt in {1..30}; do
    if curl --fail --silent --max-time 5 "$endpoint" >/dev/null; then
      ready=true
      break
    fi
    sleep 2
  done
  test "$ready" = true
done
curl --fail --silent --max-time 10 --resolve akbalans.ru:443:127.0.0.1 https://akbalans.ru/ >/dev/null
test "$(curl --silent --max-time 10 --resolve akbalans.ru:443:127.0.0.1 -o /dev/null -w '%{http_code}' https://akbalans.ru/assets/deploy-nonexistent.js)" = 404
git update-ref refs/deploy/production "$revision"
trap - ERR
# Uploaded archives are no longer needed; rollback images stay available.
rm -f "$release/release.tar.gz" "$release/frontend.tar.gz" "$release/backend.tar.gz" "$release/source.bundle"
echo "Deployment verified: $revision"
