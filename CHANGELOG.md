# Änderungen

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
