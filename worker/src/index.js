// Probetraining-Formular für Jessi's Taekwondoschule – Cloudflare Worker
//
// Ablauf pro Anfrage:
//   1. Angaben prüfen, aktuelle Einstellungen von der Website laden (Kurse, freigegebene Termine, Mailvorlagen)
//   2. Probetraining: gewählten Einstieg gegen die freigegebenen Termine prüfen; Kurs "voll" → Warteliste
//   3. PDF-Anhang auf Erreichbarkeit prüfen
//   4. Interne Mail an die Schule (alle Angaben) – schlägt sie fehl, wird abgebrochen
//   5. Bestätigung an die anfragende Person (mit PDF) – schlägt sie fehl, bekommt die Schule eine Warnmail
//      und das Formular zeigt einen Fehler (keine Danke-Seite)
// Doppelte Mails werden über die Einmal-ID des Formulars verhindert (Resend-Idempotenz, 24 Stunden).
// Es wird nichts gespeichert.
//
// Einstellungen in Cloudflare (Settings → Variables and Secrets):
//   RESEND_API_KEY   (Secret)  API-Schlüssel aus dem eigenen Resend-Konto
//   SITE_URL                   z. B. https://www.jessistaekwondoschule.de
//   ALLOWED_ORIGINS            kommagetrennt, z. B. https://www.jessistaekwondoschule.de,https://jessistaekwondoschule.de
//   MAIL_FROM_ADDRESS          probetraining@jessistaekwondoschule.de  (Absendername kommt aus Pages CMS)
//   MAIL_TO                    probetraining@jessistaekwondoschule.de  (interne Mails und Warnungen)
//   REPLY_TO        (optional) Antwortadresse für Interessenten, Standard = MAIL_TO

const ERREICHBARKEIT = [
  "vor 08:00 Uhr",
  "von 08:00 Uhr bis 12:00 Uhr",
  "von 12:00 Uhr bis 13:00 Uhr",
  "von 13:00 Uhr bis 16:00 Uhr",
  "ab 16:00 Uhr",
];
const PDF_MAX_BYTES = 15 * 1024 * 1024;
const WOCHENTAGE = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];

const FEHLER_ALLGEMEIN =
  "Deine Anfrage konnte gerade nicht verarbeitet werden. Bitte versuche es in ein paar Minuten erneut oder ruf uns an: 0162 9277072.";

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = (env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
    const cors = {
      "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0] || "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      Vary: "Origin",
    };
    const antwort = (obj, status = 200) =>
      new Response(JSON.stringify(obj), { status, headers: { ...cors, "Content-Type": "application/json" } });

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return antwort({ ok: false, error: "Nur POST erlaubt." }, 405);
    if (allowed.length && !allowed.includes(origin)) {
      return antwort({ ok: false, error: "Anfrage von dieser Seite nicht erlaubt." }, 403);
    }
    if (!env.RESEND_API_KEY || !env.SITE_URL || !env.MAIL_FROM_ADDRESS || !env.MAIL_TO) {
      console.log("Konfiguration unvollständig");
      return antwort({ ok: false, error: FEHLER_ALLGEMEIN }, 500);
    }

    let roh;
    try {
      roh = await request.json();
    } catch {
      return antwort({ ok: false, error: "Ungültige Anfrage." }, 400);
    }

    // Spamschutz: verstecktes Feld muss leer bleiben. Bots bekommen "ok", es wird nichts verschickt.
    if (roh.website) return antwort({ ok: true });

    const f = (k, max = 200) => String(roh[k] ?? "").trim().slice(0, max);
    const d = {
      buchungsId: f("buchungsId", 80),
      vorname: f("vorname"),
      nachname: f("nachname"),
      alter: f("alter", 20),
      erziehungsberechtigter: f("erziehungsberechtigter"),
      telefon: f("telefon", 50),
      email: f("email"),
      erreichbarkeit: f("erreichbarkeit"),
      standort: f("standort"),
      kurs: f("kurs"),
      erstesIso: f("erstesProbetraining", 10),
      alternativ: f("alternativeTrainingszeit", 20),
      nachricht: f("nachricht", 3000),
    };

    // Pflichtfelder
    if (!/^[A-Za-z0-9-]{8,80}$/.test(d.buchungsId)) {
      return antwort({ ok: false, error: "Bitte lade die Seite neu und versuche es erneut." }, 400);
    }
    if (["vorname", "nachname", "alter", "telefon", "email", "erreichbarkeit", "standort", "kurs"].some(k => !d[k])) {
      return antwort({ ok: false, error: "Bitte fülle alle Pflichtfelder aus." }, 400);
    }
    if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(d.email)) {
      return antwort({ ok: false, error: "Bitte gib eine gültige E-Mail-Adresse ein." }, 400);
    }
    if (!ERREICHBARKEIT.includes(d.erreichbarkeit)) {
      return antwort({ ok: false, error: "Bitte wähle, wann du erreichbar bist." }, 400);
    }

    // Aktuelle Einstellungen der Website laden
    const site = env.SITE_URL.replace(/\/$/, "");
    let config;
    try {
      const r = await fetch(`${site}/probetraining-config.json`, { cf: { cacheTtl: 30 } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      config = await r.json();
    } catch (e) {
      console.log("Config nicht ladbar", String(e));
      return antwort({ ok: false, error: FEHLER_ALLGEMEIN }, 502);
    }

    // Standort und Trainingsgruppe über ihre festen Kennungen (z. B. "kisslegg" / "kl-kinder-6-9")
    const standort = (config.standorte || []).find(s => s.id === d.standort);
    const kurs = standort && (standort.gruppen || []).find(g => g.id === d.kurs);
    if (!kurs) return antwort({ ok: false, error: "Bitte wähle Standort und Trainingsgruppe erneut aus." }, 400);

    // Art wird nur aus den Live-Einstellungen bestimmt, nie aus der Browser-Angabe
    const art = standort.status === "geplant" ? "interesse" : kurs.voll ? "warteliste" : "bestaetigung";
    const warteliste = art !== "bestaetigung"; // keine Probetrainingsbestätigung für Warteliste/Interessenten
    d.art = art;
    d.standortId = standort.id;
    d.gruppeId = kurs.id;
    d.standort = standort.name;
    d.kurs = kurs.name;
    d.adresse = standort.adresse || "";
    d.trainingszeit = [standort.trainingstag, kurs.zeit].filter(Boolean).join(", ");

    if (art === "bestaetigung") {
      const heute = heuteBerlin();
      const paar = (standort.paare || []).find(p => p.erstes === d.erstesIso);
      if (!paar || paar.erstes <= heute) {
        return antwort(
          { ok: false, error: "Dieser Termin ist nicht mehr buchbar. Bitte lade die Seite neu und wähle einen anderen Termin." },
          409
        );
      }
      d.termin1 = formatDe(paar.erstes);
      d.termin2 = formatDe(paar.zweites) + (paar.ersatz ? " (Ersatztermin)" : "");
      d.hinweis = paar.hinweis || "";
    }

    // Vorlage und PDF bestimmen (Kurs-Abweichung > Standort-Abweichung > Standard)
    const emails = config.emails || {};
    const vorlage = waehleVorlage(emails, art, standort.id, kurs.id);
    const absender = `${String(emails.absendername || "Jessi's Taekwondoschule").replace(/[<>"@\r\n]/g, "")} <${env.MAIL_FROM_ADDRESS}>`;
    if (!vorlage.betreff || !vorlage.text) {
      console.log("Mailvorlage unvollständig", art);
      return antwort({ ok: false, error: FEHLER_ALLGEMEIN }, 500);
    }

    // PDF-Anhang: ausschließlich die Datei der gewählten Trainingsgruppe – nie eine Ersatzdatei.
    // Probetraining: Pflicht. Warteliste: wird mitgeschickt, wenn vorhanden. Interessenten: kein Anhang.
    let pdfUrl = "";
    if (art !== "interesse" && kurs.pdf) pdfUrl = new URL(kurs.pdf, site + "/").toString();
    if (art === "bestaetigung" && !pdfUrl) {
      await warnung(env, "pdf", absender, `Für die Gruppe „${kurs.name}“ (${kurs.id}) ist kein PDF hinterlegt – Buchung abgelehnt`, d, warteliste);
      return antwort({ ok: false, error: FEHLER_ALLGEMEIN }, 502);
    }
    if (pdfUrl) {
      const pdfCheck = await pruefePdf(pdfUrl);
      if (!pdfCheck.ok) {
        await warnung(env, "pdf", absender, `PDF-Anhang der Gruppe „${kurs.name}“ nicht verfügbar (${pdfCheck.grund})`, d, warteliste, pdfUrl);
        return antwort({ ok: false, error: FEHLER_ALLGEMEIN }, 502);
      }
    }

    // 1) Interne Mail an die Schule
    const intern = await sendMail(env, `intern-${d.buchungsId}`, {
      from: absender,
      to: [env.MAIL_TO],
      reply_to: d.email,
      subject: `${art === "interesse" ? `Neue Interessentenanmeldung ${d.standort}` : warteliste ? "Neue Wartelisten-Anfrage" : "Neue Probetraining-Buchung"}: ${d.vorname} ${d.nachname}`,
      html: mailSchule(d, warteliste),
    });
    if (!intern.ok) return antwort({ ok: false, error: intern.konflikt ? FEHLER_NEU_LADEN : FEHLER_ALLGEMEIN }, 502);

    // 2) Bestätigung an die anfragende Person
    const werte = platzhalterWerte(d, warteliste);
    const bestaetigung = await sendMail(env, `bestaetigung-${d.buchungsId}`, {
      from: absender,
      to: [d.email],
      reply_to: env.REPLY_TO || env.MAIL_TO,
      subject: fuelle(vorlage.betreff, werte, false),
      html: rahmen(textZuHtml(vorlage.text, werte)),
      ...(pdfUrl ? { attachments: [{ path: pdfUrl, filename: dateiname(kurs.pdf) }] } : {}),
    });
    if (!bestaetigung.ok) {
      await warnung(env, "bestaetigung", absender, `Bestätigung an ${d.email} konnte nicht versendet werden`, d, warteliste);
      return antwort(
        {
          ok: false,
          error: bestaetigung.konflikt
            ? FEHLER_NEU_LADEN
            : "Die Bestätigungs-E-Mail konnte nicht verschickt werden. Bitte prüfe deine E-Mail-Adresse und versuche es erneut. Deine Angaben sind bei uns eingegangen, wir melden uns ggf. telefonisch.",
        },
        502
      );
    }

    return antwort({ ok: true, art: art === "bestaetigung" ? "probetraining" : art });
  },
};

const FEHLER_NEU_LADEN = "Bitte lade die Seite neu und sende das Formular noch einmal ab.";

// ---------- Hilfsfunktionen ----------

function heuteBerlin() {
  // ISO-Datum in deutscher Zeit
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());
}

function formatDe(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  if (!m) return iso || "";
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return `${WOCHENTAGE[dt.getUTCDay()]}, ${m[3]}.${m[2]}.${m[1]}`;
}

// Text-Vorlage: Gruppen-Abweichung > Standort-Abweichung > Standard (PDF kommt immer von der Gruppe)
function waehleVorlage(emails, art, standortId, gruppeId) {
  const basis = emails[art] || {};
  const passend = (emails.abweichungen || []).filter(
    a => a && a.standort === standortId && (!a.mailart || a.mailart === "alle" || a.mailart === art)
  );
  const nurStandort = passend.find(a => !a.gruppe);
  const mitGruppe = passend.find(a => a.gruppe && a.gruppe === gruppeId);
  const nimm = feld => (mitGruppe && mitGruppe[feld]) || (nurStandort && nurStandort[feld]) || "";
  return { betreff: nimm("betreff") || basis.betreff || "", text: nimm("text") || basis.text || "" };
}

async function pruefePdf(url) {
  try {
    const r = await fetch(url, { method: "HEAD", cf: { cacheTtl: 60 } });
    if (!r.ok) return { ok: false, grund: `HTTP ${r.status}` };
    const typ = r.headers.get("content-type") || "";
    if (!typ.includes("pdf")) return { ok: false, grund: `kein PDF (${typ || "unbekannt"})` };
    const groesse = Number(r.headers.get("content-length") || 0);
    if (groesse > PDF_MAX_BYTES) return { ok: false, grund: `zu groß (${Math.round(groesse / 1048576)} MB)` };
    return { ok: true };
  } catch (e) {
    return { ok: false, grund: String(e) };
  }
}

async function sendMail(env, idempotencyKey, payload) {
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(payload),
    });
    if (!r.ok) console.log("Resend-Fehler", r.status, await r.text());
    // 409 = gleiche Einmal-ID mit anderen Angaben (Formular wurde nach einem Fehler geändert)
    return { ok: r.ok, konflikt: r.status === 409 };
  } catch (e) {
    console.log("Resend nicht erreichbar", String(e));
    return { ok: false };
  }
}

async function warnung(env, typ, absender, grund, d, warteliste, pdfUrl) {
  const res = await sendMail(env, `warnung-${typ}-${d.buchungsId}`, {
    from: absender,
    to: [env.MAIL_TO],
    reply_to: d.email,
    subject: `⚠ Versandproblem Probetraining: ${d.vorname} ${d.nachname}`,
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5">
<p style="color:#b91c1c;font-weight:bold">${esc(grund)}</p>
${pdfUrl ? `<p>PDF: ${esc(pdfUrl)}</p>` : ""}
<p>Bitte die Person direkt kontaktieren. Die Person hat im Formular eine Fehlermeldung gesehen.</p>
${mailSchule(d, warteliste)}</div>`,
  });
  if (!res.ok) console.log("Auch die Warnmail konnte nicht versendet werden", grund);
}

function dateiname(p) {
  const name = String(p).split("/").pop() || "Info.pdf";
  return decodeURIComponent(name).replace(/_[0-9a-f]{8}(?=\.pdf$)/i, "");
}

const esc = s =>
  String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// ---------- Platzhalter & Text ----------

function platzhalterWerte(d, warteliste) {
  const anredeName = d.erziehungsberechtigter || d.vorname;
  const zeilen = warteliste
    ? [
        ["Standort", d.standort],
        ["Trainingsadresse", d.adresse],
        ["Trainingsgruppe", d.kurs],
        ["Trainingszeit", d.trainingszeit],
        ["Interesse an alternativer Trainingszeit", d.alternativ],
      ]
    : [
        ["Standort", d.standort],
        ["Trainingsadresse", d.adresse],
        ["Trainingsgruppe", d.kurs],
        ["Trainingszeit", d.trainingszeit],
        ["1. Probetraining", d.termin1 + (d.hinweis ? ` (${d.hinweis})` : "")],
        ["2. Probetraining", d.termin2],
      ];
  return {
    anrede: `Hallo ${anredeName}`,
    vorname: d.vorname,
    nachname: d.nachname,
    erziehungsberechtigter: d.erziehungsberechtigter,
    standort: d.standort,
    adresse: d.adresse,
    kurs: d.kurs,
    gruppe: d.kurs,
    trainingszeit: d.trainingszeit,
    termin1: d.termin1 || "",
    termin2: d.termin2 || "",
    buchungsdetails: { html: box(warteliste ? "Deine Angaben:" : "Deine Buchung:", zeilen) },
  };
}

/** Ersetzt {platzhalter}. Im Betreff (html=false) nur Text. */
function fuelle(text, werte, html = true) {
  return String(text).replace(/\{([a-z]+)\}/g, (m, k) => {
    if (!(k in werte)) return m;
    const v = werte[k];
    if (v && typeof v === "object") return html ? v.html : "";
    return html ? esc(v) : String(v ?? "");
  });
}

/** Einfaches Textformat aus Pages CMS → HTML: Leerzeile = Absatz, "- " = Liste, **fett** */
function textZuHtml(text, werte) {
  const bloecke = String(text).replace(/\r/g, "").split(/\n\s*\n/);
  return bloecke
    .map(b => {
      const t = b.trim();
      if (!t) return "";
      if (/^\{buchungsdetails\}$/.test(t)) return werte.buchungsdetails.html;
      const zeilen = t.split("\n");
      // Vorlagentext maskieren, dann Platzhalter (selbst maskiert) einsetzen, dann **fett**
      const zeileHtml = z => fuelle(esc(z), werte, true).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
      if (zeilen.every(z => /^\s*-\s+/.test(z))) {
        return `<ul style="margin:0 0 14px 0;padding-left:20px;">${zeilen
          .map(z => `<li>${zeileHtml(z.replace(/^\s*-\s+/, ""))}</li>`)
          .join("")}</ul>`;
      }
      // Absatz mit möglicher Überschrift (erste Zeile fett) gefolgt von Liste
      const listenStart = zeilen.findIndex(z => /^\s*-\s+/.test(z));
      if (listenStart > 0 && zeilen.slice(listenStart).every(z => /^\s*-\s+/.test(z))) {
        return `<p style="margin:0 0 6px 0;">${zeilen.slice(0, listenStart).map(zeileHtml).join("<br>")}</p><ul style="margin:0 0 14px 0;padding-left:20px;">${zeilen
          .slice(listenStart)
          .map(z => `<li>${zeileHtml(z.replace(/^\s*-\s+/, ""))}</li>`)
          .join("")}</ul>`;
      }
      return `<p style="margin:0 0 14px 0;">${zeilen.map(zeileHtml).join("<br>")}</p>`;
    })
    .join("\n");
}

// ---------- E-Mail-Layout ----------

const NAVY = "#0D1B2A";
const CYAN = "#00C5D9";

function rahmen(inhalt) {
  return `<!doctype html><html lang="de"><body style="margin:0;padding:0;background:#f1f7f6;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f1f7f6;padding:24px 0;"><tr><td align="center">
<table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:10px;overflow:hidden;">
<tr><td style="background:${NAVY};padding:24px;text-align:center;">
<div style="color:#ffffff;font-size:22px;font-weight:bold;">Jessi's Taekwondoschule</div>
<div style="color:${CYAN};font-size:14px;margin-top:4px;">Heimenkirch &amp; Kißlegg</div>
</td></tr>
<tr><td style="padding:28px;font-size:15px;line-height:1.6;">${inhalt}</td></tr></table>
<p style="font-size:12px;color:#6b7280;margin:16px;">Dies ist eine automatische Nachricht. Bei Fragen antworte einfach auf diese E-Mail.</p>
</td></tr></table></body></html>`;
}

function box(titel, zeilen) {
  const rows = zeilen
    .filter(([, v]) => v)
    .map(([k, v]) => `<div><strong>${esc(k)}:</strong> ${esc(v)}</div>`)
    .join("");
  return `<div style="background:#eef9fa;border-left:4px solid ${CYAN};border-radius:6px;padding:14px 18px;margin:4px 0 18px 0;">
<div style="font-weight:bold;margin-bottom:6px;">${esc(titel)}</div>${rows}</div>`;
}

function mailSchule(d, warteliste) {
  const zeile = (k, v) =>
    `<tr><td style="padding:6px 16px 6px 0;color:#6b7280;vertical-align:top;white-space:nowrap;">${esc(k)}:</td><td style="padding:6px 0;">${v}</td></tr>`;
  const rows = [
    zeile("Name", `<strong>${esc(d.vorname)} ${esc(d.nachname)}</strong>`),
    zeile("Alter", esc(d.alter)),
    d.erziehungsberechtigter && zeile("Erziehungsberechtigte/r", esc(d.erziehungsberechtigter)),
    zeile("Telefon", `<a href="tel:${esc(d.telefon.replace(/[^\d+]/g, ""))}">${esc(d.telefon)}</a>`),
    zeile("E-Mail", `<a href="mailto:${esc(d.email)}">${esc(d.email)}</a>`),
    zeile("Erreichbarkeit", esc(d.erreichbarkeit)),
    zeile("Standort", esc(d.standort)),
    zeile("Trainingsgruppe", `${esc(d.kurs)} <span style="color:#6b7280;font-size:12px;">(${esc(d.gruppeId)})</span>`),
    zeile("Trainingszeit", esc(d.trainingszeit)),
    d.art === "interesse"
      ? zeile("Status", `<strong style="color:#0b7f8a;">INTERESSENT – Standort noch nicht eröffnet</strong>`)
      : warteliste
      ? zeile("Status", `<strong style="color:#c2410c;">WARTELISTE – Kurs voll</strong>`)
      : zeile("1. Probetraining", esc(d.termin1 + (d.hinweis ? ` (${d.hinweis})` : ""))),
    !warteliste && zeile("2. Probetraining", esc(d.termin2)),
    warteliste && d.alternativ && zeile("Alternative Trainingszeit", esc(d.alternativ)),
    d.nachricht && zeile("Nachricht", esc(d.nachricht).replace(/\n/g, "<br>")),
    zeile("Buchungs-ID", `<span style="color:#6b7280;font-size:12px;">${esc(d.buchungsId)}</span>`),
  ]
    .filter(Boolean)
    .join("");
  const farbe = warteliste ? "#c2410c" : CYAN;
  return `<!doctype html><html lang="de"><body style="margin:0;padding:24px;background:#f1f7f6;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
<table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#fff;border-radius:10px;overflow:hidden;margin:0 auto;">
<tr><td style="background:${NAVY};padding:20px 24px;border-bottom:4px solid ${farbe};">
<div style="color:#fff;font-size:20px;font-weight:bold;">${d.art === "interesse" ? "Neue Interessentenanmeldung" : warteliste ? "Neue Wartelisten-Anfrage" : "Neue Probetraining-Buchung"}</div>
<div style="color:${CYAN};font-size:13px;margin-top:4px;">Jessi's Taekwondoschule</div></td></tr>
<tr><td style="padding:20px 24px;font-size:15px;"><table role="presentation" cellspacing="0" cellpadding="0">${rows}</table>
<p style="font-size:13px;color:#6b7280;margin-top:20px;">Tipp: Mit „Antworten“ schreibst du direkt an ${esc(d.email)}.</p></td></tr></table></body></html>`;
}
