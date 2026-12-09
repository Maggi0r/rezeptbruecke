# Direkt scannen

Ab 0.2.0-beta.1 enthält Rezeptbrücke SANE-AirScan. Es werden Geräte mit eSCL (AirScan) oder WSD unterstützt, keine beliebigen Windows-Druckertreiber. Die Webseite steuert den Scanner über den Unraid-Server. Jede Installation findet die Geräte in ihrem eigenen erreichbaren Netzwerk.

## Netzwerkscanner

Unter **Direkt scannen → Scanner suchen** ein Gerät wählen. Die App liest die angebotenen Papierquellen, Farbmodi und Auflösungen. Anschließend scannen; der Scanner bewegt sich erst beim ausdrücklichen Klick auf **Seite scannen**.

Für eine Rezeptkarte auf dem Flachbett eine Seite scannen, Karte wenden und erneut scannen. Im Einzug die genaue Anzahl **Bildseiten** angeben: zwei Blätter im Duplexmodus ergeben vier Bildseiten. Duplex nur wählen, wenn das Gerät eine entsprechende Quelle anbietet. Ein Fehler oder leerer Einzug verwirft den unvollständigen aktuellen Scanversuch, bereits gespeicherte Seiten bleiben erhalten. Maximal acht Seiten und 25 MiB pro Rezept. Ein Auftrag darf genau ein Rezept enthalten.

Die Scanseiten zunächst prüfen, falsche Seiten entfernen und **Diese Seiten als Rezept erkennen** anklicken. Erst dann startet die KI. Die Freigabe nach Tandoor bleibt ein eigener manueller Schritt. Der Scanentwurf ist für alle angemeldeten Benutzer gemeinsam sichtbar. Administratoren konfigurieren die Scanner-Verbindung; auch normale Benutzer können verfügbare Geräte auswählen und scannen.

## Gerät wird nicht gefunden

Discovery nutzt Multicast. Docker-Bridge, getrennte VLANs, Gast-WLAN oder Firewall können die automatische Suche verhindern, obwohl eine direkte Adresse erreichbar ist. Unter **Einrichtung → Direkter Scanner** kann ein manueller Scan-Endpunkt gespeichert werden. Nach Speichern erneut suchen.

- eSCL-Beispiel: `http://192.168.1.50/eSCL/` — tatsächlicher Port/Pfad hängt vom Gerät ab.
- WSD benötigt die genaue Dienstadresse des Scanners; die normale Drucker-Weboberfläche ist nicht diese Adresse.
- HTTPS-Zertifikate müssen vom Scan-Backend akzeptiert werden. Zertifikatsprüfung nicht pauschal deaktivieren.

Für automatische Suche kann auf Linux/Unraid optional **Host-Netzwerk** verwendet werden. Dann gelten Docker-Portzuordnungen nicht mehr: in den erweiterten Containereinstellungen die Variable `PORT=8088` ergänzen, einen freien Host-Port wählen und die WebUI entsprechend öffnen. Standardmäßig bleibt das bestehende Bridge-Netz unverändert. Ein privilegierter Container oder USB-Passthrough ist für diese Netzwerkscanner nicht nötig.

## Scanner am Windows-PC oder ältere Geräte

NAPS2 mit passendem Scanner-Treiber auf dem PC installieren. Dort **Scanner Sharing / Scanner freigeben** öffnen, Gerät auswählen und freigeben. Der PC muss eingeschaltet und vom Unraid-Server erreichbar sein; Freigabe optional auch bei geschlossenem NAPS2 aktivieren. Rezeptbrücke findet die Freigabe als eSCL-Gerät oder verwendet ihre manuelle Dienstadresse. NAPS2 kann auch Geräte mit proprietärem PC-Treiber über diesen gemeinsamen Weg bereitstellen. Hardwarekompatibilität bleibt vom Treiber abhängig.

Keine Scanner-Dienste ins Internet freigeben. Der öffentliche GitHub-Container ist für die eigene lokale Installation gedacht.

## Ausrichtung des Tandoor-Bildes

Bei neuen KI-Erkennungen wird die Vorderseite samt nötiger Korrekturdrehung vorgeschlagen. Das **Tandoor-Bild** ist eine separate JPEG-Kopie; Originalseiten und Original-PDF bleiben unverändert. Im Rezepteditor lassen sich Seite und Drehung in 90-Grad-Schritten korrigieren. Vor Freigabe die Vorschau prüfen. Bei unklarer Erkennung erscheint ein Hinweis. Bereits vorhandene Entwürfe bekommen keine automatische neue KI-Anfrage; sie können manuell gedreht werden. Bereits importierte Tandoor-Rezepte werden nicht automatisch verändert.

## Nach einem Neustart

Bestätigte Scanseiten bleiben im Entwurf. Eine unterbrochene Scannerbewegung wird nicht automatisch wiederholt. Bei abgebrochenem Einzug kann Papier bereits weitertransportiert worden sein; vor erneutem Scannen kontrollieren.

## Quellen

- https://github.com/alexpevzner/sane-airscan
- https://www.naps2.com/doc/scanner-sharing
- https://manpages.debian.org/bookworm/sane-utils/scanimage.1.en.html

## Rezeptkarten wenden

Bei Flachbett den Modus **Rezeptkarte** nutzen: erste Seite scannen, auf den Wendeschritt warten, Karte wenden und **Andere Seite scannen** anklicken. Die erste Seite wird vor dem Dialog gespeichert. Ein Fehler oder Abbruch des zweiten Scans erhält sie; der zweite Scan kann wiederholt werden. Browser-Neuladen und Container-Neustart erhalten den Wendeschritt. **Später fortsetzen** schließt nur den Dialog; **Kartenscan fortsetzen** öffnet ihn wieder. Vor der Erkennung entweder die zweite Seite ergänzen oder ausdrücklich nur die vorhandene Seite behalten. Die KI kann bei fehlender Rückseite einen unvollständigen Scan weiterhin ablehnen.

Einzug und Duplex verwenden den normalen Seitenmodus. Eine versehentlich zuerst gescannte Rückseite ist zulässig: Die KI verarbeitet alle Bilder gemeinsam und die erkannte Vorderseite wird anschließend in der Prüfansicht nach vorn sortiert. Originale bleiben unverändert.
