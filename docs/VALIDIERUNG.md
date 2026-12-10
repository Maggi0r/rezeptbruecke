# Prüfstand vom 6. Dezember 2026

## Automatisierte Anwendungsprüfungen

18 Tests erfolgreich mit Node.js 24.22.3 unter Windows. Befehl: `node --test --test-concurrency=1 test/*.test.js`.

Geprüft sind eigene Portionsspalten, Tandoors `no_amount`, Feldlängen, vollständige Erhaltung langer Beschreibungen, ungültige Daten, Dateiduplikate, Scan-Ruhezeit, Gruppierung von Bildern, temporäre Scandateien, Neustartbehandlung, Importfreigabe, Archivkopien, Erhalt geänderter Originale, Bildfehler nach erfolgreichem Import, unklare POST-Ergebnisse, Schutz gegen veraltete Entwürfe, API-Anfrageformate, KI-Antwortvalidierung, verschlüsselte Einstellungen, HTTP-Anmeldung, CSRF-Schutz und Geheimnisfilterung.

Tandoor und OpenAI werden dabei simuliert. Diese Tests bestätigen den eigenen Ablauf und die erwarteten Requests, nicht die tatsächlichen Antworten eines installierten Tandoor oder KI-Anbieters.

## HelloFresh-PDF und Oberfläche

Die zweitseitige Nutzer-Test-PDF wurde mit dem produktiven Poppler-Aufruf lokal gerendert. Beide Seiten wurden in der Prüfoberfläche angezeigt. Ein zuvor visuell gelesener Entwurf wurde lokal eingespielt und ausdrücklich als manuell übernommener Testentwurf markiert. Er ist nicht Teil des Installationspakets.

Im Browser geprüft: Öffnen des Auftrags, Originalseitenwechsel, Zutaten/Anleitung, Wechsel von zwei auf vier Personen, unveränderte Kartenmenge 750 g Kartoffeln bei vier Personen und Speichern des Entwurfs. Darstellung im schmalen Browserfenster visuell kontrolliert.

## Tandoor-Zielversion

Request-Felder, Zeichenlimits, Bearer-Authentifizierung, verschachtelte Zutaten/Schritte und Bild-Endpunkt anhand der Quelldateien des Tags **2.7.9** abgeglichen. Der erste Bild-Upload verwendet `PUT /api/recipe/{id}/image/`, die Rezeptanlage `POST /api/recipe/`.

## Noch auf der Zielumgebung zu prüfen

- Docker-Build, Entrypoint und Containerstart auf Unraid: auf diesem Windows-Arbeitsplatz ist kein Docker verfügbar. Unraid-Template ist als XML eingelesen worden; ein tatsächlicher Docker-/Unraid-Test steht aus.
- Tatsächliche OpenAI-Erkennung der Karte: kein API-Schlüssel hinterlegt, daher keine Anfrage gesendet und keine Qualität der automatischen Erkennung behauptet.
- Tatsächlicher Import samt Rezeptbild in Tandoor 2.7.9: keine Adresse/Zugangsdaten hinterlegt, daher noch kein Live-Import.
- Scanner-SMB-Zugriff und tatsächliches Schreibverhalten des Scanners: am Scanner und auf Unraid einzurichten.

## Empfohlener erster Abnahmelauf

1. Installer auf Unraid starten und Container-Health prüfen.
2. Tandoor-Verbindung einrichten und Lesetest ausführen.
3. OpenAI konfigurieren, Scan-Ordner aktivieren, genau eine Test-PDF hineinkopieren.
4. Nach Erkennung Original, Portionsspalte, sämtliche Zutaten und sechs Schritte vergleichen.
5. Nach Freigabe in Tandoor Zutatenübersicht, Mengen, Anleitung und Bild prüfen.
6. Original im Archiv und leeren Scan-Eingang kontrollieren. Dieselbe Datei nochmals in den Eingang legen: kein zweiter KI-Auftrag/Import.
7. Container neu starten: gespeicherte Einstellungen und Historie bleiben erhalten.

Erst nach diesem Abnahmelauf die eigene Sammlung stapelweise verarbeiten.

## GitHub-Veröffentlichung vorbereitet

Zusätzlich drei Tests für versionierte GHCR-Tags, Beta-/Stable-Trennung und das Abweisen widersprüchlicher Releaseangaben bestanden. Build-Workflow und Container-Smoke-Test sind vorbereitet, aber vor dem ersten erfolgreichen Actions-Lauf noch nicht auf GitHub ausgeführt. Installer und Template verwenden künftig das veröffentlichte Beta-Image. Das bisherige ZIP für lokalen Image-Bau entspricht dem älteren Entwicklungsstand.

## Scanner und Bildausrichtung: 0.2.0-beta.1

Erweiterte automatisierte Prüfungen decken Geräteoptionen, Adressvalidierung, abgebrochene Scans, persistente Scanseiten, explizite Übernahme in die Warteschlange, Zugriffsschutz der Scanner-Endpunkte, Deckblatt-Auswahl, Revisionsschutz und die Übergabe der gedrehten Kopie an Tandoor ab. Der echte Pillow-Test läuft unter Linux und prüft Drehrichtung, Seitenwahl und Erhalt des Originals. Unter Windows wird nur dieser Linux-Bildtest übersprungen. Der GitHub-Workflow führt vor jeder Veröffentlichung sämtliche Tests und den Neustarttest im gebauten Container aus.

Kein physischer Scanner ist an der Entwicklungsumgebung angeschlossen. Geräteerkennung, tatsächlicher Papiereinzug, Duplex und die Qualität der KI-Ausrichtung müssen auf Unraid mit echten Karten abgenommen werden. Gemeinsamer Scanentwurf statt getrennter Benutzerkonten.

## Anmeldung und Verlauf: 0.3.0-beta.1

Automatisierte HTTP-Prüfungen für Formularanmeldung ohne Basic-Popup, CSRF, Cookie-Sitzungen, Ablauf und Abmelden, Administrator-/Benutzerrechte, Sperren, Passwortwechsel, Rollenwechsel und Loginbegrenzung. Bestandsinstallation, gehashte Kennwörter/Sitzungen, Erhalt nach Neustart und Schutz vor Verlust des letzten Administrators werden geprüft. Die Quellen Upload, Webscan und Scanordner sowie das persistierte Importdatum werden geprüft. Der Container-Smoke-Test meldet sich über das neue Formular-API an und prüft Sitzung und Einstellungen nach Neustart.

## Kartenscan: 0.3.0-beta.2

Tests prüfen ersten Scan, gespeicherten Wendeschritt, Wiederaufnahme nach Neustart, Abbruch und Wiederholung der zweiten Seite, ausdrückliches Beenden ohne Rückseite, veraltete Browseraktionen, Flachbett-/Seitenzahlgrenzen und Erkennungsfreigabe. Ein Test mit vertauschten Seiten prüft gemeinsame KI-Eingabe, Zuordnung des Deckblatts, sortierte Vorschau, korrigierten Deckblattindex und Erhalt der Originaldateien. KI-Erkennungsqualität und tatsächliches Wenden am Brother müssen weiterhin mit echten Karten auf dem Server geprüft werden.

## KI-Anbieter: 0.4.0-beta.1

Tests mit simulierten API-Antworten prüfen Request-Adressen, Bildformate und Authentifizierung aller vier Anbieter, getrennte Schlüssel/Zustimmung, Migration von OpenAI, verschlüsselte Speicherung, API-Ausblendung von Geheimnissen, Guthaben-/Limitklassifikation, unvollständige Antworten sowie persistente Warteschlangenpause und Admin-Freigabe. Ollama läuft ohne Cloudschlüssel. Alte Fehler einer während der Anfrage gewechselten Konfiguration blockieren nicht den neuen Anbieter. Keine kostenpflichtigen Live-Aufrufe und kein lokales Vision-Modell in der Entwicklungsumgebung; Erkennungsqualität und Kontozugriff müssen mit den eigenen Modellen/Schlüsseln getestet werden.

## Erneuter Webscan: 0.4.0-beta.2

- UI-Regressionstests führen die ausgelieferten Navigations- und Scannerhandler aus: Rückkehr nach Abschluss, erneutes Laden der Geräteoptionen, erhaltene Einstellungen, geänderte Gerätekennung, verschwundenes Gerät, überlappende Suche und Abbruch während eines laufenden Scans.
- Zwei aufeinanderfolgende Webscan-Rezepte werden mit simuliertem Scanner, KI und Tandoor vollständig importiert.
- Browserprüfung: mehrere geführte Kartenscans hintereinander mit Wendeschritt und Rückkehr aus der Werkstatt, ohne manuelle Scannersuche. Keine Browser-Konsolenfehler.
- Der physische Brother MFC-J4335DW und dessen Netzwerkzustand sind in der Entwicklungsumgebung nicht verfügbar; der abschließende Gerätetest erfolgt auf Unraid.
