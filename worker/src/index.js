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
//
// Ausfallsicherheit (damit keine Anfrage unbemerkt verloren geht):
//   - Kann eine Mail wegen eines vorübergehenden Problems nicht verschickt werden (Resend nicht erreichbar,
//     Tages-/Monatslimit erreicht, Serverfehler, falscher API-Schlüssel), wird die Anfrage im KV-Speicher
//     „ANFRAGEN“ zwischengespeichert (höchstens 14 Tage) und alle 15 Minuten erneut versendet (Cron).
//     Nach erfolgreichem Versand wird sie sofort gelöscht. Die Person sieht eine ehrliche Meldung.
//   - Ist auch das nicht möglich, bekommt das Formular „fallback“ und bietet eine vorausgefüllte E-Mail
//     sowie die Telefonnummer an – die Angaben gehen also nie still verloren.
//   - Nachträglich unzustellbare Mails meldet Resend per Webhook (POST /resend-webhook) → Warnmail an die Schule.
//   Ohne KV-Speicher und Webhook arbeitet der Worker wie bisher (nur Fehlermeldung + Ersatzweg im Formular).
//
// Einstellungen in Cloudflare (Settings → Variables and Secrets):
//   RESEND_API_KEY   (Secret)  API-Schlüssel aus dem eigenen Resend-Konto
//   SITE_URL                   z. B. https://www.jessistaekwondoschule.de
//   ALLOWED_ORIGINS            kommagetrennt, z. B. https://www.jessistaekwondoschule.de,https://jessistaekwondoschule.de
//   MAIL_FROM_ADDRESS          probetraining@jessistaekwondoschule.de  (Absendername kommt aus Pages CMS)
//   MAIL_TO                    probetraining@jessistaekwondoschule.de  (interne Mails und Warnungen)
//   REPLY_TO        (optional) Antwortadresse für Interessenten, Standard = MAIL_TO
//   WARN_TO         (optional) zusätzliche Adresse für Warnungen, z. B. info@… (falls MAIL_TO selbst Probleme hat)
//   RESEND_WEBHOOK_SECRET (Secret, optional)  Signaturschlüssel des Resend-Webhooks (beginnt mit whsec_)
//   ANFRAGEN        (KV-Binding, optional)    Zwischenspeicher für noch nicht versendete Anfragen
//   Cron-Trigger    (optional)                */15 * * * *  → erneuter Versand zwischengespeicherter Anfragen

const ERREICHBARKEIT = [
  "vor 08:00 Uhr",
  "von 08:00 Uhr bis 12:00 Uhr",
  "von 12:00 Uhr bis 13:00 Uhr",
  "von 13:00 Uhr bis 16:00 Uhr",
  "ab 16:00 Uhr",
];
const PDF_MAX_BYTES = 15 * 1024 * 1024;
const WOCHENTAGE = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];

const AUFBEWAHRUNG_SEK = 14 * 24 * 3600; // Zwischenspeicher höchstens 14 Tage
const WARN_NACH_VERSUCHEN = [4, 24, 96]; // Erinnerung an die Schule nach ca. 1 h, 6 h, 24 h ohne Erfolg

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

    if (new URL(request.url).pathname === "/resend-webhook") return resendWebhook(request, env);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return antwort({ ok: false, error: "Nur POST erlaubt." }, 405);
    if (allowed.length && !allowed.includes(origin)) {
      return antwort({ ok: false, error: "Anfrage von dieser Seite nicht erlaubt." }, 403);
    }
    if (!env.RESEND_API_KEY || !env.SITE_URL || !env.MAIL_FROM_ADDRESS || !env.MAIL_TO) {
      console.log("Konfiguration unvollständig");
      return antwort({ ok: false, fallback: true, error: FEHLER_ALLGEMEIN }, 500);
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
    d.alterZahl = alterAus(d.alter);
    if (d.alterZahl === null) {
      return antwort({ ok: false, error: "Bitte gib das Alter als Zahl an, zum Beispiel 7." }, 400);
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
      return antwort({ ok: false, fallback: true, error: FEHLER_ALLGEMEIN }, 502);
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
    d.trainingstag = standort.trainingstag || "";
    d.zeitMail = zeitMail(kurs);
    d.trainingszeit = [d.trainingstag, d.zeitMail].filter(Boolean).join(", ");

    if (art === "bestaetigung") {
      const heute = heuteBerlin();
      const paar = (standort.paare || []).find(p => p.erstes === d.erstesIso);
      if (!paar || paar.erstes <= heute) {
        return antwort(
          { ok: false, error: "Dieser Termin ist nicht mehr buchbar. Bitte lade die Seite neu und wähle einen anderen Termin." },
          409
        );
      }
      // Immer die tatsächlich gültigen Termine (bei Ersatztermin das Ersatzdatum)
      d.datum1Iso = paar.erstes;
      d.datum2Iso = paar.zweites;
      d.termin1 = formatDe(paar.erstes);
      d.termin2 = formatDe(paar.zweites);
      d.hinweis = paar.hinweis || "";
    }

    // Textvariante bestimmen (Anmeldesituation + Alter, nicht nur die Gruppenbezeichnung)
    const emails = config.emails || {};
    const absender = `"${String(emails.absendername || "Jessi’s Taekwondoschule").replace(/[<>"@\r\n]/g, "")}" <${env.MAIL_FROM_ADDRESS}>`;
    const variante = bestimmeVariante(art, d, kurs, emails);
    d.variante = variante.schluessel;
    d.varianteText = VARIANTEN_NAME[variante.schluessel];

    // PDF-Anhang: nur bei Probetrainingsbuchungen, ausschließlich die Datei der gewählten Trainingsgruppe – nie eine Ersatzdatei.
    let pdfUrl = "";
    if (art === "bestaetigung") {
      if (!kurs.pdf) {
        await warnung(env, "pdf", absender, `Für die Gruppe „${kurs.name}“ (${kurs.id}) ist kein PDF hinterlegt – Buchung abgelehnt`, d, warteliste);
        return antwort({ ok: false, fallback: true, error: FEHLER_ALLGEMEIN }, 502);
      }
      pdfUrl = new URL(kurs.pdf, site + "/").toString();
      const pdfCheck = await pruefeDatei(pdfUrl, "pdf");
      if (!pdfCheck.ok) {
        await warnung(env, "pdf", absender, `PDF-Anhang der Gruppe „${kurs.name}“ nicht verfügbar (${pdfCheck.grund})`, d, warteliste, pdfUrl);
        return antwort({ ok: false, fallback: true, error: FEHLER_ALLGEMEIN }, 502);
      }
      d.pdfName = dateiname(kurs.pdf);
    }
    // Logo direkt in die Mail eingebettet (CID) – fehlt es, erscheint die Mail ohne Logo
    const logoUrl = `${site}/files/mail/logo-mail.png`;
    const logoDa = (await pruefeDatei(logoUrl, "image")).ok;

    let mail;
    try {
      mail = baueKundenmail(emails, variante.schluessel, platzhalter(d, standort, kurs, variante), { d, standort, kurs, logo: logoDa });
    } catch (e) {
      console.log("Mailvorlage fehlerhaft", String(e));
      await warnung(env, "vorlage", absender, `Mailvorlage „${d.varianteText}“ fehlerhaft (${String(e.message || e)}) – keine Bestätigung verschickt`, d, warteliste);
      return antwort({ ok: false, fallback: true, error: FEHLER_ALLGEMEIN }, 500);
    }
    d.betreffBestaetigung = mail.subject;

    d.eingegangen = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", dateStyle: "medium", timeStyle: "short" }).format(new Date());
    const tags = typ => [{ name: "typ", value: typ }, { name: "anfrage", value: d.buchungsId }];
    const anhaenge = [
      ...(logoDa ? [{ path: logoUrl, filename: "logo.png", content_id: "logo" }] : []),
      ...(pdfUrl ? [{ path: pdfUrl, filename: d.pdfName }] : []),
    ];
    // Vollständiger Versandauftrag – wird bei Problemen unverändert zwischengespeichert und später erneut gesendet
    const auftrag = {
      d, warteliste, absender, versuche: 0, erstellt: Date.now(),
      intern: {
        key: `intern-${d.buchungsId}`, erledigt: false,
        payload: {
          // Antwort auf die interne Mail geht direkt an die anfragende Person
          from: absender, to: [env.MAIL_TO], reply_to: d.email, tags: tags("intern"),
          subject: betreffIntern(emails, art, platzhalter(d, standort, kurs, variante, true)),
          html: mailSchule(d, warteliste),
          text: textSchule(d),
        },
      },
      bestaetigung: {
        key: `bestaetigung-${d.buchungsId}`, erledigt: false,
        payload: {
          // Antworten der Interessenten landen im Probetraining-Postfach (keine No-Reply-Adresse)
          from: absender, to: [d.email], reply_to: env.REPLY_TO || env.MAIL_TO, tags: tags("bestaetigung"),
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
          ...(anhaenge.length ? { attachments: anhaenge } : {}),
        },
      },
    };

    // 1) Interne Mail an die Schule, 2) Bestätigung an die anfragende Person
    const erg = await versende(env, auftrag);
    const artAntwort = art === "bestaetigung" ? "probetraining" : art;
    if (erg.fertig) return antwort({ ok: true, art: artAntwort });

    // Bestätigung endgültig abgelehnt (z. B. ungültige Empfängeradresse), interne Mail ist angekommen
    if (auftrag.intern.erledigt && erg.bestaetigung && !erg.bestaetigung.wiederholbar) {
      await warnung(env, "bestaetigung", absender, `Bestätigung an ${d.email} wurde abgelehnt (${erg.bestaetigung.grund}) – bitte die Person direkt kontaktieren`, d, warteliste);
      return antwort(
        {
          ok: false,
          error: erg.bestaetigung.konflikt
            ? FEHLER_NEU_LADEN
            : "Die Bestätigungs-E-Mail konnte nicht verschickt werden. Bitte prüfe deine E-Mail-Adresse. Deine Angaben sind bei uns eingegangen, wir melden uns ggf. telefonisch.",
        },
        erg.bestaetigung.konflikt ? 409 : 502
      );
    }
    if (!auftrag.intern.erledigt && erg.intern?.konflikt) return antwort({ ok: false, error: FEHLER_NEU_LADEN }, 409);

    // Vorübergehendes Problem: Anfrage zwischenspeichern und später automatisch erneut senden
    if (await zwischenspeichern(env, auftrag)) {
      console.log("Anfrage zwischengespeichert", d.buchungsId, erg.intern?.grund || erg.bestaetigung?.grund);
      return antwort({ ok: true, art: artAntwort, verzoegert: true, intern: auftrag.intern.erledigt });
    }
    // Kein Zwischenspeicher verfügbar: Warnung versuchen und Ersatzweg im Formular anbieten
    if (auftrag.intern.erledigt) {
      await warnung(env, "bestaetigung", absender, `Bestätigung an ${d.email} konnte nicht versendet werden (${erg.bestaetigung?.grund})`, d, warteliste);
      return antwort({ ok: false, error: "Deine Angaben sind bei uns eingegangen, die Bestätigungs-E-Mail konnte aber gerade nicht verschickt werden. Wir melden uns bei dir." }, 502);
    }
    return antwort({ ok: false, fallback: true, error: FEHLER_ALLGEMEIN }, 502);
  },

  // Cron-Trigger: zwischengespeicherte Anfragen erneut versenden
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(wiederholeZwischengespeicherte(env));
  },
};

// ---------- Versand, Zwischenspeicher, Wiederholung ----------

async function versende(env, auftrag) {
  const erg = {};
  for (const schritt of ["intern", "bestaetigung"]) {
    const m = auftrag[schritt];
    if (m.erledigt) continue;
    const r = await sendMail(env, m.key, m.payload);
    erg[schritt] = r;
    if (r.ok) m.erledigt = true;
    else if (schritt === "intern") break; // ohne interne Mail keine Bestätigung – die Schule muss zuerst Bescheid wissen
  }
  erg.fertig = auftrag.intern.erledigt && auftrag.bestaetigung.erledigt;
  return erg;
}

async function zwischenspeichern(env, auftrag) {
  if (!env.ANFRAGEN) return false;
  try {
    const rest = Math.max(60, AUFBEWAHRUNG_SEK - Math.floor((Date.now() - auftrag.erstellt) / 1000));
    await env.ANFRAGEN.put(`anfrage:${auftrag.d.buchungsId}`, JSON.stringify(auftrag), { expirationTtl: rest });
    return true;
  } catch (e) {
    console.log("Zwischenspeichern fehlgeschlagen", String(e));
    return false;
  }
}

async function wiederholeZwischengespeicherte(env) {
  if (!env.ANFRAGEN || !env.RESEND_API_KEY) return { offen: 0 };
  const liste = await env.ANFRAGEN.list({ prefix: "anfrage:", limit: 50 });
  let erledigt = 0;
  for (const k of liste.keys) {
    const roh = await env.ANFRAGEN.get(k.name);
    if (!roh) continue;
    const auftrag = JSON.parse(roh);
    const erg = await versende(env, auftrag);
    if (erg.fertig) {
      await env.ANFRAGEN.delete(k.name);
      erledigt++;
      continue;
    }
    // Bestätigung endgültig abgelehnt → Schule informieren, Auftrag beenden
    if (auftrag.intern.erledigt && erg.bestaetigung && !erg.bestaetigung.wiederholbar && !erg.bestaetigung.konflikt) {
      await warnung(env, "bestaetigung", auftrag.absender, `Bestätigung an ${auftrag.d.email} wurde abgelehnt (${erg.bestaetigung.grund}) – bitte die Person direkt kontaktieren`, auftrag.d, auftrag.warteliste);
      await env.ANFRAGEN.delete(k.name);
      continue;
    }
    auftrag.versuche++;
    if (WARN_NACH_VERSUCHEN.includes(auftrag.versuche)) {
      const was = auftrag.intern.erledigt ? `Bestätigung an ${auftrag.d.email}` : "interne Benachrichtigung";
      await warnung(env, `verzoegert-${auftrag.versuche}`, auftrag.absender, `Versand verzögert: ${was} konnte nach ${auftrag.versuche} Versuchen noch nicht zugestellt werden (${(erg.intern || erg.bestaetigung)?.grund}). Es wird weiter versucht.`, auftrag.d, auftrag.warteliste);
    }
    await zwischenspeichern(env, auftrag);
  }
  return { offen: liste.keys.length - erledigt, erledigt };
}

// ---------- Resend-Webhook: nachträglich unzustellbare Mails ----------

const WEBHOOK_EREIGNISSE = { "email.bounced": "unzustellbar (Bounce)", "email.failed": "Versand fehlgeschlagen", "email.complained": "als Spam markiert" };

async function resendWebhook(request, env) {
  const ok = (status = 200) => new Response(null, { status });
  if (request.method !== "POST" || !env.RESEND_WEBHOOK_SECRET) return ok(404);
  const body = await request.text();
  if (!(await pruefeSvix(env.RESEND_WEBHOOK_SECRET, request.headers, body))) return ok(401);
  let ev;
  try { ev = JSON.parse(body); } catch { return ok(400); }
  const grund = WEBHOOK_EREIGNISSE[ev.type];
  const daten = ev.data || {};
  if (!grund) return ok(); // z. B. email.delivered / email.delivery_delayed (Resend versucht weiter) → nichts zu tun
  const an = [].concat(daten.to || []).join(", ");
  const tagWert = name => {
    const t = daten.tags;
    if (Array.isArray(t)) return t.find(x => x && x.name === name)?.value || "";
    return (t && t[name]) || "";
  };
  const typ = tagWert("typ") || (an.includes(env.MAIL_TO) ? "intern" : "bestaetigung");
  if (typ === "warnung") return ok(); // keine Warnung über eine Warnung
  const empfaenger = [env.MAIL_TO, env.WARN_TO].filter(Boolean);
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5">
<p style="color:#b91c1c;font-weight:bold">Eine E-Mail wurde nachträglich als „${esc(grund)}“ gemeldet.</p>
<p><strong>Art:</strong> ${typ === "intern" ? "Interne Benachrichtigung an die Schule" : "Bestätigung an Interessent/in"}<br>
<strong>Empfänger:</strong> ${esc(an)}<br><strong>Betreff:</strong> ${esc(daten.subject || "")}<br>
<strong>Anfrage-ID:</strong> ${esc(tagWert("anfrage") || "–")}</p>
<p>${typ === "intern"
    ? "Die Angaben der Anfrage stehen nicht in dieser Warnung (es wird nichts gespeichert). Bitte im Resend-Dashboard unter „Emails“ nachsehen und das Postfach prüfen."
    : "Bitte die interne Mail zu dieser Anfrage im Postfach suchen (E-Mail-Adresse oder Anfrage-ID) und die Person telefonisch kontaktieren."}</p></div>`;
  const res = await sendMail(env, `webhook-${request.headers.get("svix-id")}`, {
    from: `Probetraining-Formular <${env.MAIL_FROM_ADDRESS}>`,
    to: typ === "intern" && env.WARN_TO ? [env.WARN_TO] : empfaenger,
    subject: `⚠ E-Mail ${grund}: ${daten.subject || an}`,
    html,
    tags: [{ name: "typ", value: "warnung" }],
  });
  // Bei Fehlschlag 500 zurückgeben – Resend stellt den Webhook dann später erneut zu
  return ok(res.ok ? 200 : 500);
}

async function pruefeSvix(secret, headers, body) {
  const id = headers.get("svix-id"), ts = headers.get("svix-timestamp"), sig = headers.get("svix-signature");
  if (!id || !ts || !sig) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false; // höchstens 5 Minuten alt
  try {
    const roh = Uint8Array.from(atob(secret.replace(/^whsec_/, "")), c => c.charCodeAt(0));
    const key = await crypto.subtle.importKey("raw", roh, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${ts}.${body}`));
    const erwartet = btoa(String.fromCharCode(...new Uint8Array(mac)));
    return sig.split(" ").some(s => s.split(",")[1] === erwartet);
  } catch {
    return false;
  }
}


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

async function pruefeDatei(url, art) {
  try {
    const r = await fetch(url, { method: "HEAD", cf: { cacheTtl: 60 } });
    if (!r.ok) return { ok: false, grund: `HTTP ${r.status}` };
    const typ = r.headers.get("content-type") || "";
    if (!typ.includes(art)) return { ok: false, grund: `falscher Dateityp (${typ || "unbekannt"})` };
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
    if (r.ok) return { ok: true };
    const text = await r.text();
    console.log("Resend-Fehler", r.status, text);
    let name = "";
    try { name = JSON.parse(text).name || ""; } catch {}
    // 409 invalid_idempotent_request = gleiche Einmal-ID mit anderen Angaben (Formular wurde nach einem Fehler geändert)
    const konflikt = r.status === 409 && name !== "concurrent_idempotent_requests";
    // Wiederholbar: Limit erreicht (429), Serverfehler (5xx), gleichzeitige Anfrage, API-Schlüssel ungültig (401/403 → nach Korrektur klappt es)
    const wiederholbar = !konflikt && (r.status === 429 || r.status >= 500 || r.status === 409 || r.status === 401 || r.status === 403);
    return { ok: false, konflikt, wiederholbar, grund: `HTTP ${r.status}${name ? ` ${name}` : ""}` };
  } catch (e) {
    console.log("Resend nicht erreichbar", String(e));
    return { ok: false, wiederholbar: true, grund: "Resend nicht erreichbar" };
  }
}

async function warnung(env, typ, absender, grund, d, warteliste, pdfUrl) {
  const res = await sendMail(env, `warnung-${typ}-${d.buchungsId}`, {
    from: absender,
    to: [env.MAIL_TO, env.WARN_TO].filter(Boolean),
    tags: [{ name: "typ", value: "warnung" }],
    reply_to: d.email,
    subject: `⚠ Versandproblem Probetraining: ${d.vorname} ${d.nachname}`,
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5">
<p style="color:#b91c1c;font-weight:bold">${esc(grund)}</p>
${pdfUrl ? `<p>PDF: ${esc(pdfUrl)}</p>` : ""}
<p>Bitte die Person direkt kontaktieren.</p>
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


// ---------- Textvarianten ----------
// A probetraining_kind · B probetraining_jugend · C probetraining_erwachsen · D warteliste_kind / warteliste_erwachsen · E vormerkung

const VARIANTEN_NAME = {
  probetraining_kind: "Probetraining Kinder (Variante A)",
  probetraining_jugend: "Probetraining Jugendliche (Variante B)",
  probetraining_erwachsen: "Probetraining Erwachsene (Variante C)",
  warteliste_kind: "Warteliste Kinder und Jugendliche",
  warteliste_erwachsen: "Warteliste Erwachsene",
  vormerkung: "Vormerkung",
};

const ANREDE_ZUSATZ = /^(frau|herr|fr\.?|hr\.?|dr\.?|prof\.?|familie|fam\.?)$/i;

/** Vorname aus „Martha Mustermann“ → „Martha“. Unklar (z. B. nur „Frau Müller“) → "" (Anrede dann „Hallo,“). */
function vornameAus(text) {
  const teile = String(text || "").replace(/[,;]/g, " ").split(/\s+/).filter(Boolean);
  let titel = false;
  while (teile.length && ANREDE_ZUSATZ.test(teile[0])) { teile.shift(); titel = true; }
  if (!teile.length) return "";
  if (titel && teile.length < 2) return ""; // „Frau Müller“: Nachname, kein Vorname
  return /^\p{L}[\p{L}'’.-]*$/u.test(teile[0]) ? teile[0] : "";
}

/** „7“, „7 Jahre“, „ca. 35“ → Zahl; sonst null */
function alterAus(text) {
  const m = /(\d{1,3})/.exec(String(text || ""));
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 3 && n <= 99 ? n : null;
}

/**
 * Anmeldesituation:
 * - ab 18 Jahren → Erwachsene (auch wenn eine erziehungsberechtigte Person eingetragen ist)
 * - unter 18 mit erziehungsberechtigter Person → Elterntext (Kind bzw. Jugendliche nach Alter, Grenze in Pages CMS)
 * - unter 18 ohne erziehungsberechtigte Person → Text in direkter Ansprache (wie Erwachsene), damit nie ein falscher Name erscheint
 */
function bestimmeVariante(art, d, kurs, emails) {
  const erwachsen = d.alterZahl >= 18;
  const eltern = !erwachsen && !!String(d.erziehungsberechtigter || "").trim();
  const jugendAb = Number(emails.jugendlich_ab) || 14;
  if (art === "interesse") return { schluessel: "vormerkung", eltern };
  if (art === "warteliste") return { schluessel: eltern ? "warteliste_kind" : "warteliste_erwachsen", eltern };
  if (!eltern) return { schluessel: "probetraining_erwachsen", eltern };
  return { schluessel: d.alterZahl >= jugendAb ? "probetraining_jugend" : "probetraining_kind", eltern };
}

// ---------- Platzhalter ----------

function zeitMail(g) {
  return g.beginn && g.ende ? `${g.beginn} bis ${g.ende} Uhr` : String(g.zeit || "").replace(/\s*[–-]\s*/g, " bis ");
}
function altersgruppe(g) {
  if (!(Number(g.alter_von) > 0)) return "";
  return g.alter_bis === null || g.alter_bis === undefined || g.alter_bis === "" ? `ab ${g.alter_von} Jahren` : `${g.alter_von} bis ${g.alter_bis} Jahre`;
}
/** Gruppenname für Interessenten ohne doppelte Altersangabe: „Kinder 6 bis 9 Jahre“ → „Kinder“ (eigene Bezeichnung in Pages CMS möglich) */
function mailBezeichnung(g) {
  if (String(g.mail_bezeichnung || "").trim()) return g.mail_bezeichnung.trim();
  return String(g.name || "").replace(/\s+(\d+\s+bis\s+\d+\s+Jahre[n]?|ab\s+\d+\s+Jahre[n]?)\s*$/i, "").trim() || g.name;
}
function wochentag(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? WOCHENTAGE[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()] : "";
}
function datumDe(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? `${m[3]}.${m[2]}.${m[1]}` : "";
}

/** Alle Platzhalter aus den geprüften Buchungsdaten und den zentralen Standortdaten. intern=true: voller Gruppenname */
function platzhalter(d, standort, kurs, variante, intern = false) {
  return {
    vorname_erziehungsberechtigter: variante.eltern ? vornameAus(d.erziehungsberechtigter) : "",
    vorname_teilnehmer: d.vorname,
    standort: standort.name,
    trainingsgruppe: intern ? kurs.name : mailBezeichnung(kurs),
    altersgruppe: altersgruppe(kurs),
    trainingstag: standort.trainingstag || "",
    trainingszeit: zeitMail(kurs),
    trainingsstaette: standort.trainingsort || "",
    strasse: standort.strasse || "",
    postleitzahl: standort.plz || "",
    ort: standort.ort || "",
    datum1: datumDe(d.datum1Iso),
    datum2: datumDe(d.datum2Iso),
    wochentag1: wochentag(d.datum1Iso),
    wochentag2: wochentag(d.datum2Iso),
    eroeffnung: standort.eroeffnung || "",
  };
}

/**
 * Setzt Platzhalter ein. Darf nie leere Platzhalter, „undefined“ oder „null“ hinterlassen:
 * - unbekannter Platzhalter → Fehler (keine Mail)
 * - leerer Wert: nur der Vorname der erziehungsberechtigten Person darf leer sein („Hallo,“), alles andere → Fehler
 */
function ersetze(text, werte) {
  return String(text || "").replace(/(\s?)\{([a-z0-9_]+)\}/g, (_, leer, k) => {
    if (!(k in werte)) throw new Error(`unbekannter Platzhalter {${k}}`);
    const v = String(werte[k] ?? "").trim();
    if (!v) {
      if (k === "vorname_erziehungsberechtigter") return "";
      throw new Error(`Platzhalter {${k}} ist leer`);
    }
    return leer + v;
  });
}

// ---------- Kundenmail: HTML + reine Textversion ----------

const TUERKIS = "#00C5D9"; // wie auf der Website
const TUERKIS_DUNKEL = "#007F8C"; // gleiche Farbfamilie, als Schrift auf Weiß gut lesbar
const TUERKIS_HELL = "#E8F9FB";
const TEXT = "#1F2933";
const GRAU = "#52606D";
const SCHRIFT = "Arial,Helvetica,sans-serif"; // Systemschrift, keine extern geladene Schriftart

function absaetze(text) {
  return String(text || "").replace(/\r/g, "").split(/\n\s*\n/).map(t => t.trim()).filter(Boolean);
}
const pHtml = t => `<p style="margin:0 0 16px 0;font-family:${SCHRIFT};font-size:16px;line-height:1.6;color:${TEXT};">${esc(t).replace(/\n/g, "<br>")}</p>`;
const h2Html = t => `<h2 style="margin:28px 0 10px 0;font-family:${SCHRIFT};font-size:18px;line-height:1.3;font-weight:bold;color:${TEXT};">${esc(t)}</h2>`;

function zelle(titel, zeilen, breite) {
  return `<td class="spalte" valign="top" width="${breite}" style="width:${breite};padding:0 12px 0 0;font-family:${SCHRIFT};font-size:15px;line-height:1.5;color:${TEXT};">
<div style="font-weight:bold;color:${TUERKIS_DUNKEL};margin:0 0 4px 0;">${esc(titel)}</div>${zeilen.filter(Boolean).map(z => `<div>${esc(z)}</div>`).join("")}</td>`;
}
function infobox(titel, kopfZeilen, spalten) {
  const breite = `${Math.floor(100 / spalten.length)}%`;
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;margin:8px 0 8px 0;background:${TUERKIS_HELL};border:1px solid #B8EDF3;border-radius:12px;">
<tr><td class="boxinnen" style="padding:20px 22px;">
${titel ? `<div style="font-family:${SCHRIFT};font-size:18px;font-weight:bold;color:${TEXT};margin:0 0 10px 0;">${esc(titel)}</div>` : ""}
${kopfZeilen.length ? `<div style="font-family:${SCHRIFT};font-size:15px;line-height:1.5;color:${TEXT};margin:0 0 14px 0;">${kopfZeilen.map((z, i) => `<div${i === 0 ? ' style="font-weight:bold;"' : ""}>${esc(z)}</div>`).join("")}</div>` : ""}
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>${spalten.map(s => zelle(s.titel, s.zeilen, breite)).join("")}</tr></table>
</td></tr></table>`;
}

/** Baut Betreff, HTML und Textversion. Wirft bei fehlerhafter Vorlage (dann wird nichts verschickt). */
function baueKundenmail(emails, schluessel, werte, { d, standort, kurs, logo }) {
  const v = emails[schluessel];
  if (!v || !v.betreff || !v.begruessung || !v.einleitung) throw new Error(`Vorlage ${schluessel} unvollständig`);
  const b = { termin1: "1. Probetraining", termin2: "2. Probetraining", trainingsort: "Trainingsort", standort: "Standort", trainingsgruppe: "Trainingsgruppe", trainingszeit: "Trainingszeit", ...(emails.beschriftungen || {}) };
  const f = t => ersetze(t, werte);
  const subject = f(v.betreff).replace(/\s+/g, " ").trim();
  const begruessung = f(v.begruessung).replace(/\s+,/, ",");
  const einleitung = absaetze(f(v.einleitung));
  const mailart = schluessel.startsWith("probetraining") ? "probetraining" : schluessel.startsWith("warteliste") ? "warteliste" : "vormerkung";
  const zusatz = (emails.standort_zusatz || [])
    .filter(z => z && z.standort === standort.id && (!z.mailart || z.mailart === "alle" || z.mailart === mailart) && String(z.text || "").trim())
    .flatMap(z => absaetze(f(z.text)));
  const hinweise = [...absaetze(f(v.hinweise)), ...zusatz];
  const abschluss = absaetze(f(v.abschluss));
  const gruss = String(emails.grussformel || "Sportliche Grüße,\nJessi").trim();
  const ortZeilen = [werte.trainingsstaette, werte.strasse, `${werte.postleitzahl} ${werte.ort}`.trim()];

  // Infobox je Mailart (Aufbau fest, Überschriften aus Pages CMS)
  let box, boxText;
  if (mailart === "probetraining") {
    const t1 = [`${werte.wochentag1}, ${werte.datum1}`, werte.trainingszeit, d.hinweis];
    const t2 = [`${werte.wochentag2}, ${werte.datum2}`, werte.trainingszeit];
    box = infobox(f(v.box_titel), [werte.trainingsgruppe, werte.altersgruppe], [
      { titel: b.termin1, zeilen: t1 }, { titel: b.termin2, zeilen: t2 }, { titel: b.trainingsort, zeilen: ortZeilen },
    ]);
    boxText = [f(v.box_titel), "", werte.trainingsgruppe, werte.altersgruppe, "", b.termin1, ...t1.filter(Boolean), "", b.termin2, ...t2, "", b.trainingsort, ...ortZeilen];
  } else if (mailart === "warteliste") {
    const sp = [
      { titel: b.standort, zeilen: [werte.standort] },
      { titel: b.trainingsgruppe, zeilen: [werte.trainingsgruppe, werte.altersgruppe] },
      { titel: b.trainingszeit, zeilen: [`${werte.trainingstag}, ${werte.trainingszeit}`] },
    ];
    box = infobox(f(v.box_titel || ""), [], sp);
    boxText = [f(v.box_titel || ""), ...sp.flatMap(s => ["", s.titel, ...s.zeilen])];
  } else {
    const sp = [
      { titel: f(v.box_titel || b.trainingsort), zeilen: ortZeilen },
      { titel: f(v.box_titel_gruppe || b.trainingsgruppe), zeilen: [werte.trainingsgruppe, werte.altersgruppe, `${werte.trainingstag}, ${werte.trainingszeit}`] },
    ];
    box = infobox("", [], sp);
    boxText = sp.flatMap(s => ["", s.titel, ...s.zeilen]);
  }

  const html = `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
<title>${esc(subject)}</title>
<style>
@media only screen and (max-width:620px){
  .aussen{padding:16px 12px !important}
  .inhalt{padding:24px 18px !important}
  .boxinnen{padding:18px 16px !important}
  .spalte{display:block !important;width:100% !important;padding:0 0 16px 0 !important}
}
</style></head>
<body style="margin:0;padding:0;background:#FFFFFF;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${esc(einleitung[0] || "")}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#FFFFFF;"><tr><td class="aussen" align="center" style="padding:28px 16px;">
<table role="presentation" width="600" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;background:#FFFFFF;">
<tr><td align="center" style="padding:8px 0 20px 0;border-bottom:3px solid ${TUERKIS};">
${logo ? `<img src="cid:logo" width="88" height="89" alt="Logo Jessi’s Taekwondoschule" style="display:block;margin:0 auto 12px auto;width:88px;height:auto;border:0;">` : ""}
<h1 style="margin:0;font-family:${SCHRIFT};font-size:24px;line-height:1.3;font-weight:bold;color:${TEXT};">Jessi’s Taekwondoschule</h1>
<div style="margin:6px 0 0 0;font-family:${SCHRIFT};font-size:16px;line-height:1.4;color:${TUERKIS_DUNKEL};font-weight:bold;">${esc(standort.name)}</div>
</td></tr>
<tr><td class="inhalt" style="padding:28px 8px 8px 8px;">
${pHtml(begruessung)}
${einleitung.map(pHtml).join("\n")}
${box}
${v.hinweise_titel ? h2Html(f(v.hinweise_titel)) : '<div style="height:16px;line-height:16px;">&nbsp;</div>'}
${hinweise.map(pHtml).join("\n")}
${abschluss.map(pHtml).join("\n")}
<p style="margin:24px 0 0 0;font-family:${SCHRIFT};font-size:16px;line-height:1.6;color:${TEXT};">${esc(gruss).replace(/\n/g, "<br>")}</p>
</td></tr></table>
</td></tr></table></body></html>`;

  const text = [
    "Jessi’s Taekwondoschule", standort.name, "",
    begruessung, "", ...einleitung.flatMap(t => [t, ""]),
    ...boxText.filter((z, i, a) => z !== "" || (i > 0 && a[i - 1] !== "")), "",
    ...(v.hinweise_titel ? [f(v.hinweise_titel), ""] : []),
    ...hinweise.flatMap(t => [t, ""]),
    ...abschluss.flatMap(t => [t, ""]),
    gruss,
  ].join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";

  // Letzte Sicherung: nie Platzhalterreste, „undefined“ oder „null“ verschicken
  for (const teil of [subject, text]) {
    if (/\{[a-z0-9_]+\}|\bundefined\b|\bnull\b|NaN/.test(teil)) throw new Error("Platzhalterrest in der Mail");
  }
  return { subject, html, text };
}

// ---------- Interne Benachrichtigung ----------

const ART_NAME = { bestaetigung: "Probetraining (Buchung)", warteliste: "Warteliste", interesse: "Vormerkung (Interessentenanmeldung)" };

function betreffIntern(emails, art, werte) {
  const i = emails.intern || {};
  const vorlage = art === "bestaetigung" ? i.betreff_probetraining || "Probetraining | {standort} | {trainingsgruppe} | {datum1} | {vorname_teilnehmer}"
    : art === "warteliste" ? i.betreff_warteliste || "Warteliste | {standort} | {trainingsgruppe} | {vorname_teilnehmer}"
    : i.betreff_vormerkung || "Vormerkung | {standort} | {trainingsgruppe} | {vorname_teilnehmer}";
  try {
    return ersetze(vorlage, werte).replace(/\s+/g, " ").trim();
  } catch {
    return `${ART_NAME[art]} | ${werte.standort} | ${werte.trainingsgruppe} | ${werte.vorname_teilnehmer}`;
  }
}

function internZeilen(d) {
  const bestaetigung = d.art === "bestaetigung";
  return [
    ["Art der Anmeldung", ART_NAME[d.art]],
    ["Eingegangen", d.eingegangen],
    ["Teilnehmer/in", `${d.vorname} ${d.nachname}`],
    ["Alter", d.alter],
    ["Erziehungsberechtigte/r", d.erziehungsberechtigter],
    ["E-Mail", d.email],
    ["Telefon", d.telefon],
    ["Erreichbar", d.erreichbarkeit],
    ["Standort", d.standort],
    ["Trainingsgruppe", `${d.kurs} (${d.gruppeId})`],
    ["Trainingstag", d.trainingstag],
    ["Trainingszeit", d.zeitMail],
    bestaetigung && ["1. Probetraining", d.termin1 + (d.hinweis ? ` (${d.hinweis})` : "")],
    bestaetigung && ["2. Probetraining", d.termin2],
    d.art === "warteliste" && d.alternativ && ["Alternative Trainingszeit", d.alternativ],
    ["Nachricht", d.nachricht],
    ["Textvariante", d.varianteText],
    ["Automatische Bestätigung", `wird direkt nach dieser Nachricht an ${d.email} verschickt (Betreff „${d.betreffBestaetigung || ""}“). Nur wenn das scheitert, kommt eine gesonderte Warnmail.`],
    ["PDF-Anhang", d.pdfName || "kein PDF (nur bei Probetrainingsbuchungen)"],
    ["Anfrage-ID", d.buchungsId],
  ].filter(z => z && z[1]);
}

function textSchule(d) {
  return internZeilen(d).map(([k, v]) => `${k}: ${v}`).join("\n") + `\n\nMit „Antworten“ schreibst du direkt an ${d.email}.\n`;
}

function mailSchule(d) {
  const rows = internZeilen(d)
    .map(([k, v]) => `<tr><td style="padding:6px 16px 6px 0;color:${GRAU};vertical-align:top;white-space:nowrap;font-family:${SCHRIFT};font-size:14px;">${esc(k)}</td><td style="padding:6px 0;font-family:${SCHRIFT};font-size:15px;color:${TEXT};">${k === "Teilnehmer/in" ? `<strong>${esc(v)}</strong>` : esc(v).replace(/\n/g, "<br>")}</td></tr>`)
    .join("");
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0;padding:24px 12px;background:#FFFFFF;">
<table role="presentation" width="600" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;margin:0 auto;">
<tr><td style="padding:0 0 12px 0;border-bottom:3px solid ${TUERKIS};font-family:${SCHRIFT};"><div style="font-size:20px;font-weight:bold;color:${TEXT};">${esc(ART_NAME[d.art])}</div><div style="font-size:14px;color:${TUERKIS_DUNKEL};margin-top:4px;">${esc(d.standort)} · ${esc(d.kurs)}</div></td></tr>
<tr><td style="padding:16px 0;"><table role="presentation" cellspacing="0" cellpadding="0">${rows}</table>
<p style="font-family:${SCHRIFT};font-size:13px;color:${GRAU};margin-top:20px;">Mit „Antworten“ schreibst du direkt an ${esc(d.email)}.</p></td></tr></table></body></html>`;
}
