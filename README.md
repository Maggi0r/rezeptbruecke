# Rezeptbrücke 0.5.0-beta.1

Rezepte aus PDF/JPEG/PNG/WebP erkennen, mit dem Original vergleichen und nach Freigabe strukturiert in Tandoor speichern. Ziel: Tandoor **2.7.9**, Unraid, ein Container. Oberfläche auf Deutsch. Kein automatischer Tandoor-Import ohne Freigabe.

## Kochbücher, Rezeptkarten, Handschrift und Backrezepte

Pro Auftrag ein Rezept mit bis zu acht Seiten. Beim Direkt-Scan für einzelne Seiten oder längere Rezepte den geführten Kartenscan ausschalten und Seiten vor der Erkennung sammeln. Für HelloFresh bleiben die einzelnen Mengenvarianten erhalten.

In der Prüfung lassen sich Rezepttyp, Anzahl bei einer einzelnen Variante und Einheit (z. B. 12 Muffins oder 1 Springform) korrigieren. Die Typauswahl korrigiert die Zuordnung im Entwurf und Archiv, ohne die KI erneut aufzurufen. Fehlende Anzahl vor Freigabe ergänzen. Mengen werden dadurch nicht skaliert. Handschrift, insbesondere Zahlen, am Original prüfen.

Die KI kann das Gerichtsfoto lokalisieren. Den automatischen Ausschnitt prüfen, bei Bedarf die ganze Seite mit Drehung übernehmen oder ohne Bild importieren. Ohne erkanntes Foto wird kein Bild an Tandoor übertragen. Die Erkennungsqualität hängt vom gewählten Modell ab.

## Installation auf Unraid

1. Projektarchiv in einen eigenen Ordner auf Unraid entpacken, beispielsweise `/mnt/user/appdata/rezeptbruecke-build`.
2. Im Unraid-Terminal in diesen Ordner wechseln und `bash install-unraid.sh` ausführen.
3. Die vorgeschlagenen Pfade bestätigen, freien Web-Port wählen und ein eigenes Web-Passwort setzen. Das Skript lädt das fertige Beta-Image aus GHCR und startet den Container. Das funktioniert, sobald die erste Beta erfolgreich veröffentlicht und das Paket öffentlich sichtbar ist.
4. `http://UNRAID-IP:8088` öffnen. Benutzername **admin**, Passwort wie bei der Installation.
5. Unter **Einrichtung** die Tandoor-Basisadresse (ohne `/api`), einen API-Schlüssel mit Lese-/Schreibrechten im richtigen Space und einen OpenAI-API-Schlüssel eintragen. Schlüssel nicht in Chats oder Screenshots veröffentlichen.
6. Einstellungen speichern und **Gespeicherte Verbindung prüfen** anklicken. Das prüft lesenden Zugriff; der erste freigegebene Import prüft die tatsächlichen Schreibrechte.
7. Bildübermittlung an OpenAI bestätigen und Scan-Ordnerüberwachung aktivieren. Bei neuen Installationen ist `gpt-6-luna` voreingestellt (bestehende Einstellungen bleiben erhalten) und austauschbar gegen ein verfügbares bildfähiges Chat-Completions-Modell mit JSON-Modus.

Standardordner:

| Unraid | Container | Zweck |
| --- | --- | --- |
| `/mnt/user/appdata/rezeptbruecke` | `/data` | SQLite, verschlüsselte Einstellungen, Schlüsseldatei, Arbeitskopien |
| `/mnt/user/Rezepte` | `/scans` | Freigabe für Scanner und Archiv |
| `/mnt/user/Rezepte/Scan-Eingang` | `/scans/Scan-Eingang` | Hierhin scannen |
| `/mnt/user/Rezepte/Archiv` | `/scans/Archiv` | Originale und Rezept-JSON nach erfolgreichem Import |

Ein Scanner mit SMB-Zugriff kann z. B. in `\\UNRAID\Rezepte\Scan-Eingang` speichern. Scanner-Zugangsdaten werden am Scanner eingerichtet. Der Container kann keinen Scanner ohne Netzwerkablage fernsteuern.

### Installation über das Unraid-Template

Nach Veröffentlichung der ersten Beta: `templates/rezeptbruecke.xml` aus diesem Repository nach `/boot/config/plugins/dockerMan/templates-user/my-rezeptbruecke.xml` kopieren. In Unraid unter Docker → Container hinzufügen das Template wählen, Pfade/Port prüfen und Passwort setzen. Nicht zusätzlich das Installationsskript starten, wenn der Container bereits über das Template eingerichtet wurde.

Das Image liegt unter `ghcr.io/maggi0r/rezeptbruecke:beta`. Es muss nicht selbst gebaut werden. Der Community-Applications-Eintrag wird **erst nach dem erfolgreichen Unraid-Betatest** eingereicht und ist noch nicht verfügbar.

### Alternative: Compose

`.env.example` als `.env` kopieren, eigenes Passwort setzen und Volume-Pfade in `compose.yaml` anpassen. Dann `docker compose pull` und `docker compose up -d` ausführen. Compose muss auf dem Host vorhanden sein; das Installationsskript braucht es nicht.

### Versionskanäle und Updates

- `beta`: veröffentlichte Vorabversionen; derzeit der Testkanal.
- `stable`: nur reguläre Releases nach erfolgreicher Abnahme. Existiert erst mit der ersten stabilen Veröffentlichung.
- `0.1.0-beta.1` usw.: feste Version zum gezielten Installieren oder Zurückwechseln.

In Unraid nach Updates suchen und den Container aktualisieren. Bei Compose `docker compose pull` und `docker compose up -d` ausführen. Appdata und Scan-Freigabe bleiben durch die Volume-Zuordnungen erhalten. Vor Updates Appdata und Tandoor sichern; ein älteres Image allein macht inkompatible Datenbankänderungen nicht rückgängig.

Quellcode und Releases: https://github.com/Maggi0r/rezeptbruecke

## Direkt vom Scanner

Der Bereich **Direkt scannen** unterstützt eSCL-/WSD-Netzwerkscanner sowie mit NAPS2 freigegebene PC-Scanner. Gerät suchen, angebotene Optionen wählen und Seiten sammeln. Erst **Diese Seiten als Rezept erkennen** startet die KI. Einrichtung, Grenzen der automatischen Suche im Docker-Netzwerk und Bilddrehung: [Scanner-Anleitung](docs/SCANNER.md).

## Scan-Regeln

- **Eine mehrseitige PDF pro Rezept** ist der einfachste Weg. Vorder-/Rückseite gemeinsam scannen.
- Für einzelne Bilder je Rezept einen eigenen Unterordner anlegen, etwa `Scan-Eingang/Pasta/01-vorne.jpg` und `02-hinten.jpg`. Namen bestimmen die Reihenfolge. Alle Seiten innerhalb der Ruhezeit ablegen; die Ruhezeit bei langsamem Scannen erhöhen.
- Einzelne Bilddateien direkt im Eingang werden jeweils als ein Rezept behandelt. Nicht alle Vorder-/Rückseiten verschiedener Rezepte lose mischen.
- Pro Rezept höchstens **8 Seiten/Bilder und 25 MiB**. PDFs mit mehreren unterschiedlichen Rezepten vorher aufteilen.
- `.part`, `.tmp`, versteckte Dateien und symbolische Links werden nicht verarbeitet. Unterordner mit temporären Dateien warten.
- Vor dem Einlesen müssen Dateien mindestens 30 Sekunden unverändert sein. Größe/Zeitstempel werden nach dem Lesen nochmals geprüft. Prüfsummen erkennen identische Dateien auch unter anderen Namen. Anders gescannte Versionen desselben Rezepts können nicht sicher als Duplikate erkannt werden.
- Doppelte Dateien bleiben mit einem Hinweis im Eingang, bis du sie selbst entfernst. Es wird kein zweiter KI-Auftrag gestartet.
- Upload im Browser ist ebenfalls möglich: eine PDF oder zusammengehörende Bilder auf einmal auswählen.

## Prüfung und Tandoor-Import

Die KI erzeugt für jede gelesene Portionsspalte eine vollständige Variante. Zutaten und Anleitung sind vor dem Import editierbar. Der Import übernimmt **die ausgewählte Variante**; zusätzliche Varianten bleiben im lokalen Entwurf/Archiv. Tandoors spätere Portionsskalierung ist proportional und ersetzt nicht die ursprünglichen HelloFresh-Spalten.

Zutaten werden als einzelne Einträge mit Menge, Einheit und Lebensmittel übergeben. Tandoor 2.7.9 verwendet bestehende gleichnamige Lebensmittel/Einheiten erneut. Die gesamte Zutatenliste hängt am ersten Zubereitungsschritt und erscheint über Tandoors Zutatenübersicht. Teilmengen bleiben im jeweiligen Anleitungstext; es werden keine Zutatenmengen pro Schritt doppelt angelegt. Mengen „nach Geschmack“ werden mit Tandoors `no_amount` gespeichert, nicht als sichtbare Nullmenge. Gedruckte Zeitspannen stehen in der Beschreibung; eine unbekannte Aufteilung in Arbeits-/Wartezeit wird nicht erfunden.

Bei neuen Erkennungen schlägt die KI die Deckblattseite und ihre Ausrichtung vor. Eine gedrehte JPEG-Kopie wird als Tandoor-Bild übertragen und kann vor der Freigabe manuell korrigiert werden. Bestehende Entwürfe ohne Vorschlag verwenden zunächst die erste Seite. Bei einem erkannten Fotoausschnitt wird nur dieser Bereich an Tandoor übertragen. Die Original-PDF bleibt erhalten. Der Import-Marker `rezeptbruecke:UUID` steht in der Tandoor-Beschreibung zur Wiedererkennung nach Verbindungsabbrüchen.

Nach erfolgreicher Rezeptanlage werden Bild und Archiv verarbeitet. Fehlschläge bei diesen beiden Schritten erzeugen **kein zweites Rezept**; im Verlauf können Bild/Archiv nachgeholt werden. Originale im Eingang werden erst nach überprüfter Archivkopie entfernt; zwischenzeitlich geänderte Originale werden nicht gelöscht. Arbeitskopien bleiben zusätzlich in Appdata erhalten. Leere Scan-Unterordner dürfen manuell entfernt werden.

## Neustarts und Fehler

- Wartende Aufträge laufen nach Neustart weiter.
- Unterbrochene KI-Erkennung steht auf „fehlgeschlagen“ und muss bewusst erneut gestartet werden, um unbemerkte doppelte API-Kosten zu vermeiden.
- Unklarer Tandoor-Import (z. B. Timeout nach dem Speichern) wird angehalten. In Tandoor prüfen, ob das Rezept mit dem Marker existiert. Vorhandene Rezept-ID zuordnen oder ausdrücklich bestätigen, dass noch kein Rezept vorhanden ist. Keine automatische Wiederholung eines unklaren POST.
- Alle Anfragen laufen seriell pro Erkennungsworker; eine einzelne defekte Datei blockiert andere Rezepte nicht. Für große Bestände zuerst wenige Karten testen und das API-Budget beim Anbieter begrenzen.
- Scan-Ordner muss für UID 99 / GID 100 schreibbar sein. Der Entrypoint passt nur die verwalteten Verzeichnisse an; keine rekursive Eigentumsänderung deiner Sammlung. Bei wechselnder PUID bestehende Appdata-Dateien passend berechtigen.

## Betrieb, Sicherung und Updates

Die Oberfläche verwendet eine eigene Anmeldeseite mit Benutzern und Rollen. Beim ersten Start nach dem Update wird `admin` mit dem bisherigen `APP_PASSWORD` angelegt. Bestehende Einstellungen, Rezepte und Scans bleiben erhalten. Danach werden Passwörter in der Benutzerverwaltung geändert; eine Änderung von `APP_PASSWORD` allein überschreibt kein bestehendes Konto. Nur im vertrauenswürdigen LAN betreiben; für Zugriff von außen einen HTTPS-Reverse-Proxy oder VPN verwenden. Kein Internet-Portforwarding auf den unverschlüsselten Web-Port. Der Scanner-Ordner ist eine eigene Unraid-Freigabe; Freigaberechte dort einstellen.

API-Schlüssel sind mit AES-256-GCM in SQLite verschlüsselt. Die lokale `secret.key` liegt daneben: Das schützt vor versehentlicher Offenlegung einzelner Datenbankdateien, nicht vor Administratoren mit Zugriff auf das gesamte Appdata. **Appdata einschließlich secret.key gemeinsam sichern**, vorzugsweise bei gestopptem Container. Zusätzlich Archiv und Tandoor sichern. Keine Zugangsdaten in Anwendungslogs.

Updates verwenden die veröffentlichten Images wie oben beschrieben. Hinweise für Maintainer, GitHub Actions und die spätere Community-Applications-Einreichung stehen in [docs/VEROEFFENTLICHUNG.md](docs/VEROEFFENTLICHUNG.md).

## Entwicklung und Prüfung

Node.js 24 und Poppler (`pdfinfo`, `pdftoppm`) erforderlich. Keine npm-Pakete nötig.

```sh
npm test
APP_PASSWORD='ein-eigenes-langes-passwort' HOST=127.0.0.1 npm start
```

Standardmäßig werden `./data` und `./scans` verwendet. Nur für eine lokale Vorschau ohne Anmeldung: `HOST=127.0.0.1 LOCAL_PREVIEW=1 node src/server.js`. Ohne Passwort ist das Binden an andere Interfaces blockiert. Im Container `LOCAL_PREVIEW` nicht setzen.

Technische Referenz für die gezielte API-Anbindung:
- https://github.com/TandoorRecipes/recipes/blob/2.7.9/cookbook/serializer.py
- https://github.com/TandoorRecipes/recipes/blob/2.7.9/cookbook/views/api.py
- https://github.com/TandoorRecipes/recipes/blob/2.7.9/recipes/settings.py
- https://developers.openai.com/api/docs/guides/images-vision

Der HTTP-Verbindungstest ist kein vollständiger Kompatibilitätstest. Ein echter Import gegen deine Installation und eine echte KI-Anfrage benötigen deine lokal eingetragenen Schlüssel. Details zum tatsächlich ausgeführten Testumfang stehen in `docs/VALIDIERUNG.md`.

## Anmeldung und Benutzerverwaltung ab 0.3

- **Administrator:** Einrichtung, Tandoor-/KI-Schlüssel, Scanner-Konfiguration und Benutzerverwaltung sowie alle Importfunktionen.
- **Benutzer:** Upload, direkter Scan, Prüfung, Import und gemeinsamer Importverlauf. Einrichtung und Benutzerverwaltung sind auch auf API-Ebene gesperrt.
- Im Adminbereich lassen sich Benutzer anlegen, Rollen ändern, Zugänge deaktivieren und Passwörter zurücksetzen (12–256 Zeichen). Änderungen beenden bestehende Sitzungen des betroffenen Kontos. Das eigene Administratorkonto kann nicht deaktiviert oder herabgestuft werden; mindestens ein aktiver Administrator bleibt erhalten.
- Die gemeinsame Bibliothek und der gemeinsame Scannerentwurf sind für alle angemeldeten Benutzer sichtbar. Es gibt keine getrennten Tandoor-Konten oder privaten Rezeptbibliotheken.
- Anmeldungen bleiben bis zu sieben Tage bestehen, auch nach einem Container-Neustart. Abmelden beendet die aktuelle Sitzung. Passwörter werden mit scrypt und individuellem Salt gehasht, Sitzungstoken nur gehasht gespeichert. Loginversuche werden begrenzt.
- Bei Betrieb ausschließlich hinter einem HTTPS-Reverse-Proxy zusätzlich `SESSION_COOKIE_SECURE=1` setzen. Der lokale HTTP-Zugriff kann dann keine Anmeldung mehr behalten.

**Administrator-Passwort vergessen:** In der Unraid-Container-Konsole `node /app/src/reset-admin.js` ausführen. Dadurch erhält das Konto `admin` das aktuell im Container hinterlegte `APP_PASSWORD` und wird wieder aktiviert. Andere Benutzer und Rezeptdaten bleiben erhalten. Eine Änderung der Unraid-Variablen erfordert vorher ein Neuerstellen des Containers über „Anwenden“. Keine Datenbankdateien löschen.

Der Importverlauf zeigt kompakte, responsive Karten mit Herkunft **Webscan**, **Upload** oder **Scanordner** und Importdatum. Bei Altbeständen ohne gespeicherte Herkunft steht **Herkunft unbekannt**; vorhandene Scanordner-Pfade erlauben weiterhin eine eindeutige Zuordnung. Ohne historisches Importdatum wird das Eingangsdatum ausdrücklich als solches angezeigt.

### Geführter Kartenscan

Im Webscan ist bei ausgewähltem Flachbett der Modus **Rezeptkarte** voreingestellt. Nach dem erfolgreichen ersten Scan erscheint ein Dialog zum Wenden. Erst **Andere Seite scannen** startet den zweiten Scan. **Später fortsetzen** erhält den Entwurf auch über einen Neustart; danach gegebenenfalls den Scanner erneut suchen und auswählen. **Nur die vorhandene Seite behalten** beendet den geführten Ablauf ausdrücklich. Einzug/Duplex und einzelne Seiten bleiben ohne Wendeschritt verfügbar.

Die KI liest alle Bilder unabhängig von der Scanreihenfolge und ordnet die Anleitung nach den gedruckten Schritten. Nach erfolgreicher Deckblatterkennung wird die Vorderseite in der Prüfansicht vorangestellt; Originaldateien bleiben unverändert. Das gilt auch für Uploads und Scanordner. Bei unklarer Zuordnung bleibt die Reihenfolge erhalten und ein Prüfhinweis erscheint. Die Erkennung ist weiterhin zu kontrollieren; das Tandoor-Bild kann manuell ausgewählt und gedreht werden. Es entsteht kein zusätzlicher KI-Aufruf für die Seitensortierung.

## KI-Anbieter und Guthabenhinweise

Im Adminbereich stehen **OpenAI**, **Claude (Anthropic)**, **Gemini (Google)** und **Ollama** zur Auswahl. API-Schlüssel, Modellname und Zustimmung werden je Anbieter getrennt und verschlüsselt gespeichert. Vorhandene OpenAI-Einstellungen werden automatisch übernommen. Bei neuen Cloudanbietern Schlüssel und eine dort für dein Konto verfügbare, bildfähige Modell-ID eintragen; die App wählt kein kostenpflichtiges Modell ohne deine Eingabe. Jeden Anbieter vor dem Wechsel speichern. Leere Schlüsselfelder behalten den jeweils gespeicherten Schlüssel. Es gibt keinen automatischen Anbieterwechsel.

Bei eindeutigen Guthabenfehlern, Abrechnungsproblemen oder erreichten Ausgaben-/Anfragelimits erscheint ein Hinweis. Die weitere KI-Erkennung pausiert, auch nach einem Neustart; neue Scans bleiben in der Warteschlange. Auch ein ungültiger Schlüssel, fehlende Modellberechtigung oder eine unterbrochene Anbieter-Verbindung pausiert die Erkennung. Nach Behebung im Adminbereich **Problem behoben · Warteschlange freigeben** anklicken. Bereits fehlgeschlagene Rezepte bleiben bis zum ausdrücklichen erneuten Start unverändert. Änderungen am aktiven Anbieter, Modell oder Schlüssel heben eine bisherige Pause auf; offene Aufträge verwenden dann die neu gespeicherte Konfiguration.

Die Hinweise stammen aus tatsächlichen API-Fehlerantworten. Ein HTTP 429 kann ein kurzfristiges Anfrage-/Tokenlimit bedeuten und ist nicht automatisch ein leeres Guthaben. Ein zu langes Rezept bzw. eine abgeschnittene Modellantwort wird nicht als Guthabenmangel bezeichnet. Die Oberfläche zeigt keinen geschätzten Restkontostand.

### Ollama auf Unraid oder im LAN

1. Ollama separat installieren, z. B. als eigenen Unraid-Container. Ein lokal installiertes **Vision-Modell** wählen; reine Textmodelle können die Rezeptseiten nicht lesen. Modellgröße, RAM und GPU müssen zusammenpassen.
2. Für rein lokalen Betrieb im Ollama-Container **OLLAMA_NO_CLOUD=1** setzen. Cloudmodelle bzw. Aliasnamen dafür nicht verwenden.
3. Unter Adminbereich → Bilderkennung **Ollama** auswählen. Die vom Rezeptbrücke-Container erreichbare Basisadresse eintragen, z. B. `http://192.168.1.50:11434`, ohne `/api/chat` oder `/v1`. `localhost` bezeichnet aus Rezeptbrücke heraus den Rezeptbrücke-Container selbst. Bei br0 eine erreichbare LAN-Adresse verwenden.
4. Den exakten Namen des installierten Vision-Modells eintragen und der Übermittlung an diesen Server zustimmen. Ein Cloud-API-Schlüssel ist nicht erforderlich und wird nicht an Ollama gesendet.

Ollama-Erkennung wartet bis zu zehn Minuten; bei zu wenig RAM/GPU oder einem zu kleinen Modellkontext Modell-/Serverkonfiguration prüfen. Lokale Erkennungsqualität bitte mit eigenen Karten testen. Es wird kein Ollama-Server und kein Modell automatisch installiert.

Technische Grundlage: [OpenAI-Fehlercodes](https://developers.openai.com/api/docs/guides/error-codes), [Claude Messages](https://platform.claude.com/docs/en/api/messages/create), [Claude Vision](https://platform.claude.com/docs/en/build-with-claude/vision), [Gemini OpenAI-Kompatibilität](https://ai.google.dev/gemini-api/docs/openai), [Ollama Vision](https://docs.ollama.com/capabilities/vision), [Ollama lokal ohne Cloud](https://docs.ollama.com/faq#how-do-i-disable-ollamas-cloud-features). Stand: 9. Dezember 2026.
