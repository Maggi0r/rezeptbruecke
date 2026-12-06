# Veröffentlichung und Updates

## Zieladressen

- Repository: `https://github.com/Maggi0r/rezeptbruecke`
- Container: `ghcr.io/maggi0r/rezeptbruecke`
- Unraid-Template: `templates/rezeptbruecke.xml`
- Lizenz: MIT, siehe `LICENSE`

Diese Konfiguration allein bedeutet nicht, dass das Repository oder die Images bereits veröffentlicht wurden. Erst erfolgreiche GitHub-Actions-Läufe und ein anonym abrufbares GHCR-Paket bestätigen die Verfügbarkeit.

## Erste Beta

1. Öffentliches Repository `Maggi0r/rezeptbruecke` anlegen und ausschließlich den Quellcode auf `main` hochladen. `data/`, `scans/`, `tmp/`, `.env`, Datenbanken, Schlüssel und Nutzer-PDFs sind ausgeschlossen.
2. Den Workflow **Test, build and publish** abwarten. Er prüft Shell-Syntax, baut das Image, führt die Anwendungstests im Linux-Container aus und prüft Anmeldung, UID/GID sowie Einstellungen nach Container-Neustart. Ein normaler Push veröffentlicht noch kein Image.
3. Auf dem geprüften Commit eine GitHub-Vorabversion mit Tag **v0.1.0-beta.1** veröffentlichen. Die Version muss `package.json` entsprechen, und „Set as a pre-release“ muss aktiviert sein.
4. Der Release-Workflow prüft erneut und veröffentlicht **das tatsächlich getestete Image** als `ghcr.io/maggi0r/rezeptbruecke:0.1.0-beta.1` und `:beta`.
5. Unter GitHub Packages die Sichtbarkeit dieses Pakets auf **Public** stellen, falls sie anfangs Private ist. Ein öffentliches Repository macht ein neues Paket nicht automatisch öffentlich. Danach auf einem nicht angemeldeten Rechner `docker pull ghcr.io/maggi0r/rezeptbruecke:beta` prüfen.
6. Beta auf Unraid installieren und den Abnahmelauf in `VALIDIERUNG.md` durchführen. Erst danach die stabile Veröffentlichung und die App-Katalogeinreichung vorbereiten.

## Beta-Updates direkt aus GitHub

Ein Main-Commit mit dem ausdrücklichen Marker `[publish beta]` veröffentlicht nach bestandenen Prüfungen das getestete Image mit der Beta-Version aus `package.json` und dem Tag `beta`. Dafür muss eine neue `X.Y.Z-beta.N`-Version gesetzt sein; stabile Versionen werden über diesen Weg abgewiesen. Normale Main-Commits und Pull Requests veröffentlichen weiterhin nichts. Eine zusätzliche GitHub-Release-Erstellung ist für diesen Beta-Weg nicht nötig. Unraid-Nutzer mit `:beta` erhalten das Image über **Nach Updates suchen → Aktualisieren**. Automatische Benachrichtigungen hängen von den Updateprüfungs-/Benachrichtigungseinstellungen ihres Unraid-Servers ab.

## Reguläre Releases

Version in `package.json`, API-Status und Oberflächenanzeige erhöhen, Changelog ergänzen und Tests bestehen lassen. Anschließend auf dem geprüften Commit ein reguläres Release `vX.Y.Z` veröffentlichen. Dieses erzeugt die feste Version und aktualisiert `stable`, nicht `beta`.

Nur neue, aufsteigende Versionen veröffentlichen. Keine bestehenden Release-Tags verschieben oder ältere Releases nachträglich neu veröffentlichen, da die Veröffentlichung den jeweiligen Kanal auf diesen Stand setzt. Für Hotfixes eine neue Patch-Version anlegen. Ein Vorabversionstag darf niemals als reguläres Release markiert werden: Der Workflow bricht vor dem Push ab.

Die GHCR-Anmeldung nutzt den kurzlebigen `GITHUB_TOKEN` mit `packages: write`. Es sind keine persönlichen GitHub-Zugangstokens und keine OpenAI-/Tandoor-Schlüssel als Actions-Secrets nötig. Nutzeranfragen an KI/Tandoor sind kein Bestandteil der CI.

Aktuell wird `linux/amd64` auf GitHubs Ubuntu-Runner gebaut und getestet, passend zum vorgesehenen Unraid-Host. ARM-Images sind nicht enthalten. Docker-Basisimage und GitHub Actions werden durch Dependabot zur Aktualisierung vorgeschlagen.

## Community Applications – nach dem Betatest

Das öffentliche Repository enthält `ca_profile.xml`, eigenes `icon.svg`, MIT-Lizenz, README und `templates/rezeptbruecke.xml`. Vor einer stabilen Einreichung das Template auf den dann vorhandenen `stable`-Kanal umstellen und Beta-Hinweise entsprechend aktualisieren.

Im offiziellen Portal https://ca.unraid.net/submit das Repository zuordnen, **Validate** und **Scan** ausführen und die Vorschau kontrollieren. Erst bei bestandenen Prüfungen zur Prüfung einreichen. Eine Einreichung ist keine automatische Aufnahme. Die im Portal erforderliche Zustimmung zu dessen Bedingungen erfolgt durch den Kontoinhaber.

## Veröffentlichungskontrolle

- Keine Nutzerrezepte, Screenshots mit privaten Inhalten, Appdata oder Zugangsdaten im Git-Baum.
- Containerprüfung grün und Release-Version korrekt.
- Image anonym abrufbar, beide veröffentlichten Tags zeigen auf dasselbe Image.
- Unraid-Installation und echter Tandoor-Import erfolgreich.
- Vor stabilen Updates Datenmigrationen und Rückkehr zur vorherigen Version dokumentieren.

Referenzen: https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images und https://ca.unraid.net/submit/help/builders
