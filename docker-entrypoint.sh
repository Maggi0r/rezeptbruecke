#!/bin/sh
set -eu
umask 007
case "$PUID" in ''|*[!0-9]*) echo 'PUID muss numerisch sein.' >&2; exit 1;; esac
case "$PGID" in ''|*[!0-9]*) echo 'PGID muss numerisch sein.' >&2; exit 1;; esac
mkdir -p "$DATA_DIR" "$DATA_DIR/jobs" "$SCAN_DIR/Scan-Eingang" "$SCAN_DIR/Archiv"
if [ "$(id -u)" = '0' ]; then
  # D-Bus authenticates the numeric UID against the container's user database.
  # Unraid's UID 99 (and custom IDs) need an actual local account before D-Bus starts.
  if ! getent group "$PGID" >/dev/null; then
    groupadd --gid "$PGID" "rezeptbruecke-$PGID"
  fi
  if ! getent passwd "$PUID" >/dev/null; then
    useradd --uid "$PUID" --gid "$PGID" --no-user-group --no-create-home --no-log-init --home-dir "$DATA_DIR" --shell /usr/sbin/nologin "rezeptbruecke-$PUID"
  fi
  chown "$PUID:$PGID" "$DATA_DIR" "$DATA_DIR/jobs" "$SCAN_DIR/Scan-Eingang" "$SCAN_DIR/Archiv"
  # Optional discovery daemons; manual scanner addresses work without multicast.
  mkdir -p /run/dbus /run/avahi-daemon
  chmod 755 /run/dbus /run/avahi-daemon
  rm -f /run/dbus/pid /run/avahi-daemon/pid
  (umask 022; dbus-daemon --system --fork) || echo 'Scanner-Unterstützung: D-Bus nicht verfügbar.' >&2
  (umask 022; avahi-daemon --daemonize --no-chroot) || echo 'Scanner-Unterstützung: Avahi nicht verfügbar.' >&2
  exec gosu "$PUID:$PGID" "$@"
fi
exec "$@"
