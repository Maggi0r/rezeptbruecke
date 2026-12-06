#!/bin/sh
set -eu
umask 007
case "$PUID" in ''|*[!0-9]*) echo 'PUID muss numerisch sein.' >&2; exit 1;; esac
case "$PGID" in ''|*[!0-9]*) echo 'PGID muss numerisch sein.' >&2; exit 1;; esac
mkdir -p "$DATA_DIR" "$DATA_DIR/jobs" "$SCAN_DIR/Scan-Eingang" "$SCAN_DIR/Archiv"
if [ "$(id -u)" = '0' ]; then
  chown "$PUID:$PGID" "$DATA_DIR" "$DATA_DIR/jobs" "$SCAN_DIR/Scan-Eingang" "$SCAN_DIR/Archiv"
  # Optional discovery daemons; manual scanner addresses work without multicast.
  mkdir -p /run/dbus /run/avahi-daemon
  rm -f /run/dbus/pid /run/avahi-daemon/pid
  dbus-daemon --system --fork || echo 'Automatische Scannersuche: D-Bus nicht verfügbar.' >&2
  avahi-daemon --daemonize --no-chroot || echo 'Automatische Scannersuche: Avahi nicht verfügbar. Manuelle Adresse verwenden.' >&2
  exec gosu "$PUID:$PGID" "$@"
fi
exec "$@"
