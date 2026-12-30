# Jessi's Taekwondoschule – Website

Statische Website für www.jessistaekwondoschule.de, gehostet über GitHub Pages.

## Inhalte bearbeiten (ohne Programmieren)

1. https://app.pagescms.org öffnen, mit GitHub anmelden, dieses Repository wählen.
2. Bereiche im linken Menü:

| Menüpunkt | Was dort geändert wird |
|---|---|
| Startseite | Hinweis „Neuer Standort“ (ein/aus, Text, Button) |
| Standorte, Trainingsgruppen & Probetermine | Adressen, Trainingstag, Status (aktiv/geplant), Gruppen mit Alter, Zeiten, „voll“, PDF-Anhang je Gruppe, Einstiegstermine und Ersatztermine |
| Ferienzeiten & Trainingsausfälle | Trainingsfreie Ferien je Standort (werden angezeigt) und weitere Ausfälle (nur für Probetrainings) |
| Bestätigungsmails | Absendername, Betreff und Text für Buchung, Warteliste und Interessenten, Abweichungen je Standort/Gruppe |
| Aktuelles | Beiträge mit Entwurf, Archiv, Standort, Bildern, Galerie und YouTube-Links |
| Downloads / Download-Kategorien | PDFs hochladen, austauschen, Status (sichtbar/ausgeblendet/archiviert), Ablaufdatum, Reihenfolge |
| Mitgliedsbeiträge, Flex-Abo & Anmeldegebühr | alle Preise und Texte |
| Trainerteam | Profile, Bilder, Qualifikationen, ein-/ausblenden, neue Trainer |
| Lernvideos | Videos und Gürtelzuordnung |

3. Speichern. Nach ca. 1–2 Minuten ist die Änderung online (Fortschritt unter „Actions“ auf GitHub).
   Vor jeder Veröffentlichung prüft `scripts/check-inhalte.mjs` alle Inhalte. Bei einem Fehler bleibt die bisherige
   Website online und GitHub schickt eine E-Mail. Den Grund zeigt der rote Lauf unter „Actions“ → „build“ → „pnpm build“.

### Dokument vollständig entfernen
1. In „Downloads“ den Eintrag löschen.
2. In „Bilder & Dokumente“ die PDF-Datei löschen.
3. Nach dem nächsten Build ist die Datei nicht mehr abrufbar. Ältere Fassungen bleiben in der Versionsgeschichte
   des öffentlichen Repositorys einsehbar – vertrauliche Dateien deshalb nie hochladen. Muss eine Datei auch dort
   verschwinden, kann Claude Code die Versionsgeschichte bereinigen.

„Ausgeblendet“ bedeutet nur „nicht angezeigt“. Die Datei bleibt unter ihrer Adresse erreichbar und ist **nicht** geschützt.

### Dauerhafte Links
- Standortseiten: `/taekwondo-heimenkirch`, `/taekwondo-kisslegg`, `/taekwondo-leutkirch`
- Probetraining mit Vorauswahl: `/probetraining?standort=leutkirch`
- Downloads: `/download/<kennung>/` zeigt immer auf die aktuell hinterlegte Datei

## Aufbau

| Ordner | Inhalt |
|---|---|
| `content/` | Alle bearbeitbaren Inhalte (JSON) |
| `shared/` | Gemeinsame Regeln: Termine, Standorte, Seitentitel |
| `scripts/` | Inhaltsprüfung vor dem Build, Nachbearbeitung (Seiten, Sitemap, Download-Links) |
| `client/public/files/` | Bilder und PDFs |
| `client/src/` | Seiten und Design (React + Tailwind) |
| `worker/` | Mail-Helfer für das Probetraining-Formular (Cloudflare Worker + Resend) |
| `.pages.yml` | Einstellungen für den Verwaltungsbereich |
| `.github/workflows/deploy.yml` | Automatischer Build und Veröffentlichung |

## Formular

Das Formular schickt die Angaben an den Cloudflare Worker (Adresse steht in der Repository-Variable `FORM_ENDPOINT`).
Der Worker verschickt zwei E-Mails über Resend und speichert nichts. Einrichtung: siehe `worker/README.md`.

Personenbezogene Daten (z. B. Export alter Anfragen) gehören **nie** in dieses Repository – es ist öffentlich.
