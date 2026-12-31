# Rezeptbrücke

[English](#english) · [Deutsch](#deutsch) · [Releases](https://github.com/Maggi0r/rezeptbruecke/releases) · [Unraid template / Vorlage](templates/rezeptbruecke.xml)

## English

**Turn paper recipes into editable recipes in Tandoor.** Scan a cookbook page, upload a recipe card or drop a PDF into a watched folder. Rezeptbrücke shows the original alongside the extracted ingredients and instructions. You review the draft and decide when to send it to Tandoor Recipes.

The app runs in Docker and includes an Unraid template. The web interface is in German. The target Tandoor version is **2.7.9**.

### From scan to recipe

1. **Collect the pages.** Upload PDF, JPEG, PNG or WebP files, use a compatible eSCL or WSD network scanner, or save to `Scan-Eingang`. Keep one recipe per job, up to eight pages and 25 MiB. For two-sided cards, the flatbed guide prompts you to turn the card over.
2. **Check the draft.** Compare ingredient amounts, units, steps and timings with the original. Select a printed serving column or enter a missing yield such as 12 muffins. Check handwriting and the suggested photo crop carefully.
3. **Approve the import.** Tandoor receives structured ingredients and steps, with an optional photo. The history links to the saved recipe. Originals and recipe data are archived after import.

### Install on Unraid

1. Save the [template XML](https://raw.githubusercontent.com/Maggi0r/rezeptbruecke/main/templates/rezeptbruecke.xml) as `/boot/config/plugins/dockerMan/templates-user/my-rezeptbruecke.xml`. In **Docker → Add Container**, select the template. Check the paths below and set an initial password of at least 12 characters.
2. Open `http://UNRAID-IP:8088` and sign in as `admin`. In **Adminbereich**, enter your Tandoor base URL without `/api` and a read/write API token for the desired space.
3. Choose OpenAI, Claude, Gemini or a separate Ollama server with a vision model. Cloud providers receive the recipe images and may charge for API use. Save your settings and test the connection. Enable folder monitoring if needed.

**Docker Compose** users can copy `.env.example` to `.env`, set `APP_PASSWORD`, adjust the volumes in [compose.yaml](compose.yaml) and run `docker compose up -d`.

### Storage and updates

| Unraid default | Container | Contents |
| --- | --- | --- |
| `/mnt/user/appdata/rezeptbruecke` | `/data` | Database, encryption key, settings and working files |
| `/mnt/user/Rezepte` | `/scans` | Incoming scans in `Scan-Eingang` and imported originals in `Archiv` |

Back up both folders and Tandoor before updating. For stable releases use `ghcr.io/maggi0r/rezeptbruecke:stable`. Existing beta users can change `:beta` to `:stable` in the Unraid container's **Repository** field and apply the change. Keep the existing volumes. Future updates appear under **Docker → Check for Updates**.

## Deutsch

**Aus Papier wird ein bearbeitbares Rezept in Tandoor.** Scanne eine Kochbuchseite, lade eine Rezeptkarte hoch oder speichere eine PDF im überwachten Ordner. In der Rezeptbrücke siehst du das Original neben den erkannten Zutaten und Arbeitsschritten. Erst nach deiner Freigabe wird das Rezept in Tandoor Recipes gespeichert.

Die Anwendung läuft in Docker und enthält eine Unraid-Vorlage. Die Weboberfläche ist deutschsprachig und auf **Tandoor 2.7.9** ausgelegt.

### Vom Scan zum Rezept

1. **Seiten sammeln.** Lade PDF-, JPEG-, PNG- oder WebP-Dateien hoch, nutze einen kompatiblen eSCL- oder WSD-Netzwerkscanner oder speichere die Datei in `Scan-Eingang`. Pro Auftrag ist ein Rezept mit bis zu acht Seiten und insgesamt 25 MiB möglich. Bei doppelseitigen Karten erinnert dich die Flachbettführung ans Wenden.
2. **Entwurf prüfen.** Vergleiche Mengen, Einheiten, Schritte und Zeiten mit dem Original. Wähle eine gedruckte Portionsspalte oder ergänze eine fehlende Angabe wie 12 Muffins. Prüfe handschriftliche Zahlen und den vorgeschlagenen Fotoausschnitt besonders sorgfältig.
3. **Import freigeben.** Tandoor erhält einzelne Zutaten und Schritte sowie auf Wunsch ein Foto. Der Importverlauf verlinkt das gespeicherte Rezept. Die Originale und Rezeptdaten landen nach dem Import im Archiv.

### Auf Unraid installieren

1. Speichere die [XML-Vorlage](https://raw.githubusercontent.com/Maggi0r/rezeptbruecke/main/templates/rezeptbruecke.xml) unter `/boot/config/plugins/dockerMan/templates-user/my-rezeptbruecke.xml`. Wähle sie unter **Docker → Container hinzufügen** aus. Prüfe die Pfade und setze ein Startpasswort mit mindestens 12 Zeichen.
2. Öffne `http://UNRAID-IP:8088` und melde dich als `admin` an. Trage im **Adminbereich** die Tandoor-Basisadresse ohne `/api` und einen API-Schlüssel mit Lese- und Schreibrechten für den gewünschten Space ein.
3. Wähle OpenAI, Claude, Gemini oder einen separaten Ollama-Server mit bildfähigem Modell. Cloudanbieter erhalten die Rezeptbilder und können API-Kosten berechnen. Speichere die Einstellungen, prüfe die Verbindung und aktiviere bei Bedarf die Ordnerüberwachung.

Für **Docker Compose** kopierst du `.env.example` nach `.env`, setzt `APP_PASSWORD`, passt die Pfade in [compose.yaml](compose.yaml) an und startest mit `docker compose up -d`.

### Daten und Updates

| Unraid-Standardpfad | Container | Inhalt |
| --- | --- | --- |
| `/mnt/user/appdata/rezeptbruecke` | `/data` | Datenbank, Schlüsseldatei, Einstellungen und Arbeitskopien |
| `/mnt/user/Rezepte` | `/scans` | Neue Scans in `Scan-Eingang` und importierte Originale in `Archiv` |

Sichere vor Updates beide Ordner und Tandoor. Für reguläre Releases verwende `ghcr.io/maggi0r/rezeptbruecke:stable`. Wenn du bereits die Beta nutzt, ändere in Unraid beim Bearbeiten des Containers im Feld **Repository** die Endung `:beta` auf `:stable` und klicke auf **Anwenden**. Behalte deine bisherigen Pfade bei. Weitere Updates findest du unter **Docker → Nach Updates suchen**.

[Ausführliches Handbuch](HANDBUCH.md) · [Scanner einrichten](docs/SCANNER.md) · [Änderungen](CHANGELOG.md) · [Lizenz](LICENSE)
