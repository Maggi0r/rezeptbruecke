#!/bin/bash
# Installation auf Unraid, aus dem entpackten Projektordner starten.
set -euo pipefail
cd -- "$(dirname -- "$0")"
command -v docker >/dev/null || { echo 'Docker fehlt. Dieses Skript im Unraid-Terminal ausführen.'; exit 1; }
docker info >/dev/null
if docker container inspect rezeptbruecke >/dev/null 2>&1; then
  echo 'Container rezeptbruecke existiert bereits. Für Updates siehe README.md. Es wurde nichts geändert.'
  exit 1
fi
read -r -p 'Datenordner [/mnt/user/appdata/rezeptbruecke]: ' data_path
data_path=${data_path:-/mnt/user/appdata/rezeptbruecke}
read -r -p 'Rezept-Freigabe [/mnt/user/Rezepte]: ' scan_path
scan_path=${scan_path:-/mnt/user/Rezepte}
read -r -p 'Web-Port [8088]: ' web_port
web_port=${web_port:-8088}
[[ "$data_path" == /* && "$scan_path" == /* && "$data_path" != / && "$scan_path" != / ]] || { echo 'Bitte absolute Ordnerpfade angeben.'; exit 1; }
[[ "$web_port" =~ ^[0-9]+$ ]] && (( web_port >= 1024 && web_port <= 65535 )) || { echo 'Ungültiger Port.'; exit 1; }
read -r -s -p 'Web-Passwort (mindestens 12 Zeichen): ' APP_PASSWORD
echo
[[ ${#APP_PASSWORD} -ge 12 ]] || { echo 'Passwort zu kurz.'; exit 1; }
read -r -s -p 'Passwort wiederholen: ' repeated_password
echo
[[ "$APP_PASSWORD" == "$repeated_password" ]] || { echo 'Passwörter stimmen nicht überein.'; exit 1; }
unset repeated_password
image='ghcr.io/maggi0r/rezeptbruecke:stable'
docker pull "$image"
mkdir -p -- "$data_path" "$scan_path"
export APP_PASSWORD
docker run -d --name rezeptbruecke --restart unless-stopped --stop-timeout 240 \
  --security-opt no-new-privileges:true -p "$web_port:8080" \
  -e APP_PASSWORD -e PUID=99 -e PGID=100 \
  -v "$data_path:/data" -v "$scan_path:/scans" "$image"
unset APP_PASSWORD
echo "Installation gestartet. Öffne http://UNRAID-IP:$web_port und melde dich mit admin und deinem Passwort an."
echo 'Danach im Adminbereich Tandoor und den KI-Anbieter verbinden. Status: docker logs rezeptbruecke'
