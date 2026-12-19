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
