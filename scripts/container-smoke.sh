#!/bin/bash
set -euo pipefail
image=${1:?Image required}
name="rezeptbruecke-smoke-${GITHUB_RUN_ID:-local}-${RANDOM}"
volume="${name}-data"
password='ci-only-not-a-real-password'
cookies=$(mktemp)
cleanup() { rm -f "$cookies"; docker logs "$name" 2>/dev/null || true; docker rm -fv "$name" >/dev/null 2>&1 || true; docker volume rm "$volume" >/dev/null 2>&1 || true; }
trap cleanup EXIT
docker volume create "$volume" >/dev/null
docker run -d --name "$name" --security-opt no-new-privileges:true -p 127.0.0.1::8080 -e APP_PASSWORD="$password" -v "$volume:/data" "$image" >/dev/null
port=$(docker port "$name" 8080/tcp | sed 's/.*://')
url="http://127.0.0.1:$port"
ready=0
for attempt in $(seq 1 30); do
  if curl --silent --fail "$url/health" >/dev/null; then ready=1; break; fi
  sleep 1
done
[ "$ready" = 1 ] || { echo 'Container wurde nicht bereit.' >&2; exit 1; }
[ "$(curl --silent -o /dev/null -w '%{http_code}' "$url/api/config")" = 401 ]
curl --silent --show-error --fail -c "$cookies" -H 'Content-Type: application/json' -H 'X-Rezeptbruecke: 1' -d "{\"username\":\"admin\",\"password\":\"$password\"}" "$url/api/auth/login" >/dev/null
curl --silent --show-error --fail -b "$cookies" -H 'Content-Type: application/json' -H 'X-Rezeptbruecke: 1' -d '{"model":"smoke-model","scanEnabled":false}' "$url/api/config"
docker exec "$name" node -e "const fs=require('node:fs');const s=fs.readFileSync('/proc/1/status','utf8');if(!/^Uid:\\s+99\\s/m.test(s)||!/^Gid:\\s+100\\s/m.test(s))process.exit(1)"
docker restart "$name" >/dev/null
# Docker may assign a different ephemeral host port after a restart.
port=$(docker port "$name" 8080/tcp | sed 's/.*://')
url="http://127.0.0.1:$port"
for attempt in $(seq 1 30); do
  if curl --silent --fail -b "$cookies" "$url/api/config" | grep -q '"model":"smoke-model"'; then exit 0; fi
  sleep 1
done
echo 'Einstellungen nach Neustart nicht erhalten.' >&2
exit 1
