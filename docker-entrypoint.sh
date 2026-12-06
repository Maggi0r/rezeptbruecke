#!/bin/sh
set -eu
umask 007
case "$PUID" in ''|*[!0-9]*) echo 'PUID muss numerisch sein.' >&2; exit 1;; esac
case "$PGID" in ''|*[!0-9]*) echo 'PGID muss numerisch sein.' >&2; exit 1;; esac
mkdir -p "$DATA_DIR" "$DATA_DIR/jobs" "$SCAN_DIR/Scan-Eingang" "$SCAN_DIR/Archiv"
if [ "$(id -u)" = '0' ]; then
  chown "$PUID:$PGID" "$DATA_DIR" "$DATA_DIR/jobs" "$SCAN_DIR/Scan-Eingang" "$SCAN_DIR/Archiv"
  exec gosu "$PUID:$PGID" "$@"
fi
exec "$@"
