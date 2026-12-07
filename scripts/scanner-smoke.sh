#!/bin/bash
set -euo pipefail
image=${1:?Image required}
expected=${2:-success}
scanner_uid=${3:-99}
scanner_gid=${4:-100}
name="rezeptbruecke-discovery-${GITHUB_RUN_ID:-local}-${RANDOM}"
cleanup() { docker logs "$name" 2>/dev/null || true; docker rm -fv "$name" >/dev/null 2>&1 || true; }
trap cleanup EXIT
docker run -d --name "$name" --security-opt no-new-privileges:true -e APP_PASSWORD=ci-only-not-a-real-password -e PUID="$scanner_uid" -e PGID="$scanner_gid" -e PORT=8099 "$image" >/dev/null
wait_ready() {
  for attempt in $(seq 1 30); do
    if docker exec "$name" node -e "fetch('http://127.0.0.1:8099/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"; then return 0; fi
    sleep 1
  done
  return 1
}
wait_ready
check_discovery() {
  docker exec "$name" sh -c 'mkdir -p /tmp/scanner-smoke; chmod 755 /tmp/scanner-smoke; printf "airscan\n" > /tmp/scanner-smoke/dll.conf'
  local output status
  status=0
  output=$(docker exec --user "$scanner_uid:$scanner_gid" "$name" env SANE_CONFIG_DIR=/tmp/scanner-smoke SANE_DEBUG_AIRSCAN=1 scanimage -L 2>&1) || status=$?
  if [ "$expected" = denied ]; then
    if ! grep -q 'avahi_client_new failed: Access denied' <<< "$output"; then
      printf '%s\n' "$output"
      echo 'Expected baseline Avahi permission failure was not reproduced.' >&2
      return 1
    fi
    echo 'Baseline reproduced: Avahi access denied for the application UID.'
    return 0
  fi
  if [ "$status" != 0 ] || grep -qiE 'avahi_client_new failed|access denied|failed to load|permission denied' <<< "$output"; then
    printf '%s\n' "$output"
    return 1
  fi
  # An empty device list is normal on CI. Verify actual Avahi D-Bus access too.
  docker exec --user "$scanner_uid:$scanner_gid" "$name" dbus-send --system --print-reply --reply-timeout=5000 --dest=org.freedesktop.Avahi / org.freedesktop.Avahi.Server.GetVersionString
  docker exec "$name" sh -c 'getent passwd "$PUID" >/dev/null; getent group "$PGID" >/dev/null'
  # Healthcheck must use the configured port, including in host-network setups.
  docker exec "$name" node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
  echo "Scanner backend and Avahi are accessible with UID $scanner_uid and GID $scanner_gid."
}
check_discovery
if [ "$expected" = success ]; then
  docker restart "$name" >/dev/null
  wait_ready
  check_discovery
fi
