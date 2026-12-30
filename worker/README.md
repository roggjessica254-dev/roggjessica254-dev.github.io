# Mail-Helfer für das Probetraining-Formular

Ein Cloudflare Worker (kostenloser Tarif reicht) nimmt das Formular entgegen und verschickt über Resend:

1. eine interne Mail mit allen Angaben an probetraining@jessistaekwondoschule.de
2. die Bestätigung an die anfragende Person: Probetraining oder Warteliste, mit PDF als echtem Anhang

Kurse, freigegebene Termine (inklusive Ersatzterminen) und die Mailvorlagen liest er live aus
`<SITE_URL>/probetraining-config.json`. Diese Datei entsteht beim Build aus den Inhalten in Pages CMS.
Der Worker speichert nichts. Es gibt keine Datenbank.

Zuverlässigkeit:
- Der gewählte Einstieg wird gegen die freigegebenen Termine geprüft. Buchbar ist ein Termin bis zum Vortag.
- Vor dem Versand wird geprüft, ob das PDF erreichbar ist.
- Doppelte Mails verhindert die Einmal-ID des Formulars (Resend-Idempotenz, 24 Stunden).
- Die Danke-Seite erscheint nur, wenn beide Mails von Resend angenommen wurden. Scheitert die Bestätigung,
  bekommt die Schule eine Warnmail und die Person eine Fehlermeldung.

## Einrichtung

1. **Resend:** Konto anlegen → Domains → `jessistaekwondoschule.de` hinzufügen, Region EU → die angezeigten
   DNS-Einträge bei SiteGround eintragen → „Verify“. Die vorhandenen MX-Einträge bleiben unverändert.
   Danach unter API Keys einen Schlüssel mit „Sending access“ für diese Domain erstellen.
2. **Cloudflare:** Konto anlegen → Workers & Pages → Create → Worker → Name `probetraining` → Deploy →
   „Edit code“ → den Inhalt von `src/index.js` einfügen → Deploy.
3. Worker → Settings → Variables and Secrets:
   - `RESEND_API_KEY` (Typ **Secret**)
   - `SITE_URL` = `https://roggjessica254-dev.github.io` (nach dem Domainwechsel: `https://www.jessistaekwondoschule.de`)
   - `ALLOWED_ORIGINS` = `https://roggjessica254-dev.github.io,https://www.jessistaekwondoschule.de,https://jessistaekwondoschule.de`
   - `MAIL_FROM_ADDRESS` = `probetraining@jessistaekwondoschule.de`
   - `MAIL_TO` = `probetraining@jessistaekwondoschule.de`
4. Die Worker-Adresse (z. B. `https://probetraining.NAME.workers.dev`) in GitHub unter Settings → Secrets and
   variables → Actions → **Variables** als `FORM_ENDPOINT` eintragen.

## Ausfallsicherheit (empfohlen, kostenlos)

Damit keine Anfrage unbemerkt verloren geht, wenn Resend kurz ausfällt oder das Tageslimit (100 Mails, kostenloser Tarif) erreicht ist:

| Fall | Was passiert |
|---|---|
| Interne Mail klappt nicht | Bestätigung wird **zurückgehalten**, Anfrage zwischengespeichert, alle 15 Min. neuer Versuch – erst intern, dann Bestätigung |
| Intern ok, Bestätigung klappt vorübergehend nicht | Bestätigung wird automatisch nachgeschickt (keine doppelte interne Mail) |
| Bestätigung endgültig abgelehnt (z. B. Tippfehler in der Adresse) | Person sieht Hinweis, Schule bekommt Warnmail |
| Tages-/Monatslimit erreicht, Resend nicht erreichbar | Zwischenspeichern + automatische Wiederholung; nach ca. 1 h, 6 h und 24 h Hinweis „Versand verzögert“ an die Schule |
| Mail wird nachträglich unzustellbar (Bounce) | Resend meldet das per Webhook → Warnmail an die Schule |
| Nicht einmal Zwischenspeichern möglich | Formular zeigt „Angaben per E-Mail senden“ (vorausgefüllt) und die Telefonnummer |

Zwischengespeichert wird nur, solange der Versand aussteht (höchstens 14 Tage), danach automatisch gelöscht.

**Einrichtung im Cloudflare-Dashboard (Workers & Pages → Worker):**

1. *Storage & Databases → KV → Create namespace* `jts-anfragen`. Im Worker unter *Settings → Bindings → Add → KV namespace*: Variable **`ANFRAGEN`**, Namespace `jts-anfragen`.
2. *Settings → Triggers → Cron Triggers → Add*: `*/15 * * * *`.
3. Optional *Settings → Variables*: **`WARN_TO`** = zweite Adresse für Warnungen (z. B. `info@jessistaekwondoschule.de`).
4. Resend-Webhook: In Resend *Webhooks → Add Endpoint*, URL `https://<worker-adresse>/resend-webhook`, Ereignisse `email.bounced`, `email.failed`, `email.complained`. Den angezeigten Signing Secret (`whsec_…`) im Worker als Secret **`RESEND_WEBHOOK_SECRET`** hinterlegen.

Ohne diese Schritte funktioniert das Formular wie bisher; nur die automatische Wiederholung und die Bounce-Meldungen fehlen.

**Grenzen:** Fällt Resend länger aus, können auch die Warnmails nicht verschickt werden – die Anfrage bleibt aber gespeichert und wird nachgeholt. Kostenlose KV-Grenze: 1.000 Schreibvorgänge pro Tag (weit mehr als nötig).

## Bestätigungsmails (Stand 30.12.2026)

| Fall | Vorlage in Pages CMS | Anhang |
|---|---|---|
| ab 18 Jahren | Probetraining Erwachsene (C) | PDF der Gruppe |
| unter 18 mit erziehungsberechtigter Person, jünger als „jugendlich ab“ | Probetraining Kinder (A) | PDF der Gruppe |
| unter 18 mit erziehungsberechtigter Person, ab „jugendlich ab“ (Standard 14) | Probetraining Jugendliche (B) | PDF der Gruppe |
| unter 18 ohne erziehungsberechtigte Person | Probetraining Erwachsene (direkte Ansprache) | PDF der Gruppe |
| Gruppe „voll“ | Warteliste Kinder und Jugendliche bzw. Erwachsene | keiner |
| Standort „geplant“ | Interessentenanmeldung Leutkirch | keiner |

- Das PDF kommt ausschließlich über die feste Gruppenkennung (Feld „Infoblatt für die Bestätigungsmail“). Fehlt es, wird nicht bestätigt und die Schule bekommt eine Warnmail.
- Anrede: Vorname der erziehungsberechtigten Person (erstes Wort, ohne „Frau“, „Herr“, „Dr.“, „Familie“). Ist er nicht sicher erkennbar, lautet die Anrede „Hallo,“. Das Geschlecht wird nie abgeleitet.
- Absender `"Jessi’s Taekwondoschule" <MAIL_FROM_ADDRESS>`, Antwortadresse der Bestätigung `REPLY_TO` bzw. `MAIL_TO` (probetraining@…), Antwortadresse der internen Mail = Adresse der anfragenden Person.
- HTML und reine Textversion, Logo per CID eingebettet (`/files/mail/logo-mail.png`), Systemschrift, keine externen Bilder.
- **In Resend unter Domains → Tracking Open- und Click-Tracking ausgeschaltet lassen** (Standard). Sonst fügt Resend Zählpixel und umgeleitete Links ein.
- Reihenfolge: zuerst die interne Benachrichtigung, erst danach die Bestätigung. Schlägt die interne Mail fehl, wird keine Bestätigung verschickt (Zwischenspeicher und Wiederholung siehe oben). So kann eine Familie keine Bestätigung bekommen, ohne dass die Schule davon weiß.
