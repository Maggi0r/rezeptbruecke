# Änderungen

## 0.5.0

- Erste stabile Veröffentlichung auf Basis von 0.5.0-beta.1. Unraid-Vorlage, Installationsskript und Compose verwenden jetzt den Kanal `stable`.
- Zweisprachige Projektbeschreibung und separate ausführliche Anleitung in HANDBUCH.md.

## 0.5.0-beta.1

- Automatische Rezepttyp-Erkennung und Korrektur im Entwurf für Rezeptkarten, klassische Rezepte, Handschrift und Backrezepte. Mehrseitige Vorlagen bleiben ein Rezept.
- Fehlende Anzahl nachtragen, Ausbeute in eigenen Einheiten an Tandoor übergeben und Portionsspalten beibehalten.
- Gerichtsfoto nach der Drehung automatisch zuschneiden, ganze Seite wählen oder ohne Foto importieren.

## 0.4.0-beta.2

- Beim Öffnen von „Direkt scannen“ wird die Geräteverbindung automatisch neu geprüft. Der bisherige Scanner und unterstützte Scaneinstellungen bleiben ausgewählt; ein nächstes Rezept benötigt keine manuelle Scannersuche.
- Scanneraktionen besitzen eine eigene Bedienungssperre während der Geräteprüfung. Ein verschwundener Scanner wird gemeldet und nicht unbemerkt durch ein anderes Gerät ersetzt.

## 0.4.0-beta.1

- Anbieterwahl für OpenAI, Claude (Anthropic), Gemini (Google) und einen separat betriebenen Ollama-Server mit Vision-Modell. Getrennte, verschlüsselte Zugangsdaten und Zustimmung je Anbieter; bestehende OpenAI-Einstellungen bleiben erhalten.
- Verständliche Guthaben-, Abrechnungs-, Ausgabenlimit- und Anfrage-/Tokenlimit-Hinweise. Bei Anbieterproblemen pausiert die Warteschlange persistent bis zur Admin-Freigabe oder einer Änderung der aktiven KI-Konfiguration. Fehlgeschlagene Aufträge werden nicht automatisch wiederholt.
- Kein automatischer Anbieterwechsel und keine geschätzte Restguthabenanzeige. Lokales Ollama erhält keine Cloudschlüssel; reine lokale Nutzung mit deaktivierter Ollama-Cloud dokumentiert.

## 0.3.0-beta.2

- Geführter Flachbett-Kartenscan mit Wendeschritt nach erfolgreichem ersten Scan, ausdrücklichem Start der zweiten Seite und fortsetzbarem Entwurf. Fehler/Abbruch erhalten die erste Seite; parallele Browser können keinen veralteten Kartenschritt starten.
- KI liest Vorder-/Rückseite unabhängig von ihrer Eingangsreihenfolge, ordnet die Anleitung nach Schrittnummern und stellt die erkannte Vorderseite in der Prüfansicht voran. Originale bleiben unverändert; kein zusätzlicher KI-Aufruf.

## 0.3.0-beta.1

- Eigene Anmeldeseite mit persistenten Cookie-Sitzungen und Abmelden statt HTTP-Basic-Fenster. Vorhandenes Container-Passwort wird einmalig als Zugang für admin übernommen.
- Benutzerverwaltung: Benutzer anlegen, Admin-/Benutzerrolle vergeben, Zugang deaktivieren und Passwort zurücksetzen. Einrichtung und Benutzerverwaltung sind serverseitig Administratoren vorbehalten; gemeinsame Rezeptbibliothek und Scanentwurf bleiben erhalten.
- Kompakte Importkarten nebeneinander mit Herkunft (Webscan, Upload, Scanordner) und Datum. Altbestände ohne Metadaten werden entsprechend gekennzeichnet.
- Zusätzliche Tests für Anmeldung, Rechte, Sitzungssperren, Migration und Herkunft.

## 0.2.0-beta.2

- Scanner-Erkennung: konfigurierter PUID/PGID wird vor dem D-Bus-Start als Containerkonto aufgelöst bzw. angelegt. Avahi-Laufzeitverzeichnisse erhalten passende Zugriffsrechte; Appdata bleibt mit restriktiver Dateimaske geschützt. Der App-Prozess läuft weiterhin unter PUID/PGID.
- Avahi-Zugriffsfehler werden in der Oberfläche gemeldet statt als leere Geräteliste ausgegeben.
- Container-Healthcheck verwendet den eingestellten Web-Port auch bei Host-Netzwerkbetrieb.
- Zusätzliche Linux-Containerprüfungen für den bisherigen Avahi-Fehler, Standard-/benutzerdefinierte IDs und Container-Neustart. Kein physischer Scanner für diese Prüfungen erforderlich.

## 0.2.0-beta.1

- Direkter Scanbereich mit SANE-AirScan: Netzwerkscanner suchen, Papierquelle, Farbmodus und Auflösung wählen; manuelle eSCL-/WSD-Endpunktadresse und NAPS2-Freigaben werden unterstützt.
- Bis zu acht Bildseiten als persistenten Entwurf sammeln, Vorschau, Seiten entfernen, Scan abbrechen und erst ausdrücklich zur KI-Erkennung übergeben. Flachbett einzeln, Einzug mit genauer Seitenzahl, Duplex nur bei entsprechend angebotener Quelle.
- KI schlägt Deckblatt und Drehung vor. Gedrehte Bildkopie mit manueller Korrektur vor dem Tandoor-Import; Originale bleiben unverändert. Bestehende Entwürfe können manuell korrigiert werden.
- OpenAI-Ablehnungsgrund sichtbar; neue Installationen starten mit gpt-6-luna. Bestehende Modellwahl bleibt erhalten.
- Mit `[publish beta]` markierte Main-Commits veröffentlichen nach erfolgreichen Tests das fertige Beta-Image. Bestehende Unraid-Installation mit `:beta` erhält es über die Updateprüfung.

Hardwaretest erforderlich: keine Zusage für jedes Scannermodell. Automatische Suche im Docker-Bridge-Netz kann eingeschränkt sein; manuelle Endpunktadresse oder Host-Netzwerk verwenden. Scanentwurf ist innerhalb einer Instanz gemeinsam sichtbar.

## 0.1.0-beta.1

Erste öffentliche Beta: Scan-Ordner, PDF-/Bild-Upload, OpenAI-Bilderkennung, getrennte Portionsvarianten, manuelle Prüfung und Import in Tandoor 2.7.9. Persistente Warteschlange, Originalarchiv, Duplikaterkennung und Wiederherstellung unklarer Importe.

GitHub Actions baut und testet den Linux-Container. Veröffentlichte Vorabversionen erzeugen versionierte GHCR-Images und aktualisieren `beta`; stabile Releases aktualisieren ausschließlich `stable`. Ein erfolgreicher Live-Test auf Unraid und mit Tandoor ist vor der ersten stabilen Veröffentlichung erforderlich.
