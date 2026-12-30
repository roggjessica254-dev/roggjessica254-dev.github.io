// Prüft vor jedem Build alle Inhalte aus Pages CMS.
// Bei einem Fehler bricht der Build ab: die bisherige Website bleibt online, GitHub meldet den Fehler per E-Mail.
// Hinweise (⚠) blockieren nicht, erscheinen aber im Protokoll unter GitHub → Actions.
//
// Fehlende Gruppen-PDFs: auf dem Entwicklungszweig nur ein Hinweis, auf dem Hauptzweig (Veröffentlichung)
// ein Fehler – so ist vor der Freischaltung erkennbar, welche PDF noch fehlt.
import fs from "node:fs";
import path from "node:path";
import { pruefeTermine, parseIso } from "../shared/termine.js";

const root = path.resolve(import.meta.dirname, "..");
const lies = f => JSON.parse(fs.readFileSync(path.join(root, "content", f), "utf8"));
const STRENG = process.env.GITHUB_REF === "refs/heads/main" || process.env.STRENG === "1";

const fehler = [];
const hinweise = [];
const dateiDa = p => p && fs.existsSync(path.join(root, "client", "public", String(p).replace(/^\//, "")));
const groesse = p => fs.statSync(path.join(root, "client", "public", String(p).replace(/^\//, ""))).size;
const MB = 1024 * 1024;

const standortDaten = lies("standorte.json");
const ferien = lies("ferienzeiten.json");
const emails = lies("emails.json");
const downloads = lies("downloads.json");
const kategorien = lies("download-kategorien.json");
const trainer = lies("trainer.json");
const beitraege = lies("beitraege.json");
const startseite = lies("startseite.json");
const lernvideos = lies("lernvideos.json");

// ---------- Standorte & Gruppen ----------
const standortIds = new Set();
const gruppenIds = new Map(); // id → standortId
for (const s of standortDaten.standorte || []) {
  if (!/^[a-z0-9-]+$/.test(s.id || "")) fehler.push(`Standort „${s.name}“: technische Kennung fehlt oder ist ungültig.`);
  if (standortIds.has(s.id)) fehler.push(`Standort-Kennung „${s.id}“ ist doppelt vergeben.`);
  standortIds.add(s.id);
  if (!["aktiv", "geplant"].includes(s.status)) fehler.push(`${s.name}: Status muss „aktiv“ oder „geplant“ sein.`);
  if (s.status === "geplant" && !String(s.eroeffnung_text || "").trim()) hinweise.push(`${s.name}: Eröffnungszeitraum ist leer.`);
  if (!(s.gruppen || []).length) fehler.push(`${s.name}: keine Trainingsgruppe angelegt.`);
  for (const g of s.gruppen || []) {
    if (!/^[a-z0-9-]+$/.test(g.id || "")) fehler.push(`${s.name}: Gruppe „${g.name}“ hat keine gültige technische Kennung.`);
    if (gruppenIds.has(g.id)) fehler.push(`Gruppen-Kennung „${g.id}“ ist doppelt vergeben.`);
    gruppenIds.set(g.id, s.id);
    if (!/^\d{2}:\d{2}$/.test(g.beginn || "") || !/^\d{2}:\d{2}$/.test(g.ende || "")) fehler.push(`${s.name} / ${g.name}: Beginn und Ende im Format 17:00 eintragen.`);
    else if (g.ende <= g.beginn) fehler.push(`${s.name} / ${g.name}: Ende liegt nicht nach dem Beginn.`);
    if (!(Number(g.alter_von) > 0)) fehler.push(`${s.name} / ${g.name}: Mindestalter fehlt.`);
    if (g.alter_bis !== null && g.alter_bis !== "" && g.alter_bis !== undefined && Number(g.alter_bis) < Number(g.alter_von)) fehler.push(`${s.name} / ${g.name}: Höchstalter ist kleiner als Mindestalter.`);
    if (!(g.bereiche || []).length) hinweise.push(`${s.name} / ${g.name}: keinem Bereich (Kinder/Jugendliche/Erwachsene) zugeordnet – erscheint auf keiner Trainingsseite.`);
    // PDF der Gruppe (nie Ersatzdatei)
    if (g.pdf) {
      // Fehlt die Datei noch (z. B. Dateiname schon eingetragen, Upload folgt), ist die Gruppe nicht buchbar.
      // Im Entwicklungszweig nur ein Hinweis, vor einer Veröffentlichung (main) ein Fehler.
      if (!dateiDa(g.pdf)) (STRENG && s.status === "aktiv" ? fehler : hinweise).push(`${s.name} / ${g.name}: PDF ${g.pdf} wurde nicht gefunden${s.status === "aktiv" ? " – Gruppe ist nicht buchbar" : ""}.`);
      else if (!/\.pdf$/i.test(g.pdf)) fehler.push(`${s.name} / ${g.name}: Anhang ist keine PDF-Datei.`);
      else if (groesse(g.pdf) > 15 * MB) fehler.push(`${s.name} / ${g.name}: PDF ist größer als 15 MB.`);
      else if (groesse(g.pdf) > 4 * MB) hinweise.push(`${s.name} / ${g.name}: PDF ist ${(groesse(g.pdf) / MB).toFixed(1)} MB groß – unter 2 MB wäre für Handys besser.`);
    } else if (s.status === "aktiv") {
      (STRENG ? fehler : hinweise).push(`PDF fehlt: ${g.nr ? g.nr + " " : ""}${s.name} – ${g.name} (${g.id}). Ohne PDF ist diese Gruppe nicht buchbar.`);
    }
  }
}
for (const id of ["leutkirch", "heimenkirch", "kisslegg"]) {
  if (!ferien[id]) hinweise.push(`Ferienzeiten: kein Bereich für „${id}“.`);
}

// ---------- Termine ----------
const t = pruefeTermine(standortDaten, ferien);
fehler.push(...t.fehler);
hinweise.push(...t.hinweise);
for (const [sid, e] of Object.entries(ferien)) {
  if (!e || typeof e !== "object" || !("ferien" in e)) continue;
  for (const f of e.ferien || []) {
    if (!parseIso(f.von)) fehler.push(`Ferienzeiten ${sid}: Datum „${f.von}“ ungültig.`);
    if (f.bis && (!parseIso(f.bis) || f.bis < f.von)) fehler.push(`Ferienzeiten ${sid}: „bis“ (${f.bis}) liegt vor „von“ (${f.von}).`);
  }
  for (const a of e.weitere_ausfaelle || []) if (!parseIso(a.datum)) fehler.push(`Ausfälle ${sid}: Datum „${a.datum}“ ungültig.`);
}

// ---------- Mailvorlagen ----------
// Platzhalter je Vorlage (verständliche Liste auch in .pages.yml und README)
const P_BASIS = ["vorname_erziehungsberechtigter", "vorname_teilnehmer", "standort", "trainingsgruppe", "altersgruppe", "trainingstag", "trainingszeit", "trainingsstaette", "strasse", "postleitzahl", "ort"];
const P_TERMINE = ["datum1", "datum2", "wochentag1", "wochentag2"];
const VORLAGEN = {
  probetraining_kind: [...P_BASIS, ...P_TERMINE],
  probetraining_jugend: [...P_BASIS, ...P_TERMINE],
  probetraining_erwachsen: [...P_BASIS, ...P_TERMINE],
  warteliste_kind: P_BASIS,
  warteliste_erwachsen: P_BASIS,
  vormerkung: [...P_BASIS, "eroeffnung"],
};
const FELDER = ["betreff", "begruessung", "einleitung", "box_titel", "box_titel_gruppe", "hinweise_titel", "hinweise", "abschluss"];
const PFLICHT = ["betreff", "begruessung", "einleitung"];
// Schreibstil laut Vorgabe: keine Ausrufezeichen, keine Gedanken-/Bindestriche als Satzzeichen, keine Emojis, keine Telefonnummer
const stilFehler = text => {
  const t = String(text || "");
  const f = [];
  if (t.includes("!")) f.push("Ausrufezeichen");
  if (/[–—]|\s-\s|\s-$|^-\s/m.test(t)) f.push("Gedanken- oder Bindestrich als Satzzeichen");
  if (/\p{Extended_Pictographic}/u.test(t)) f.push("Emoji");
  if (/(\+49|\b0)\d{2,5}[\s/]*\d{3,}/.test(t)) f.push("Telefonnummer");
  return f;
};
const pruefeText = (wo, text, erlaubt) => {
  for (const m of String(text || "").matchAll(/\{([^{}]*)\}/g)) {
    if (!erlaubt.includes(m[1].trim())) fehler.push(`Mailvorlage ${wo}: unbekannter Platzhalter {${m[1]}}. Erlaubt: ${erlaubt.map(p => `{${p}}`).join(" ")}`);
  }
  for (const f of stilFehler(text)) fehler.push(`Mailvorlage ${wo}: enthält ${f}.`);
};
if (!String(emails.absendername || "").trim()) fehler.push("Mailvorlagen: Absendername fehlt.");
if (/[<>"@]/.test(emails.absendername || "")) fehler.push('Mailvorlagen: Der Absendername darf keine Zeichen < > " @ enthalten.');
if (!(Number(emails.jugendlich_ab) >= 6 && Number(emails.jugendlich_ab) <= 17)) fehler.push("Mailvorlagen: „Jugendlich ab“ muss eine Zahl zwischen 6 und 17 sein.");
if (!String(emails.grussformel || "").trim()) fehler.push("Mailvorlagen: Grußformel fehlt.");
pruefeText("Grußformel", emails.grussformel, []);
for (const [k, v] of Object.entries(emails.beschriftungen || {})) pruefeText(`Beschriftung ${k}`, v, []);
for (const [art, erlaubt] of Object.entries(VORLAGEN)) {
  const v = emails[art];
  if (!v) { fehler.push(`Mailvorlage ${art} fehlt.`); continue; }
  for (const f of PFLICHT) if (!String(v[f] || "").trim()) fehler.push(`Mailvorlage ${art}: ${f} darf nicht leer sein.`);
  for (const f of FELDER) pruefeText(`${art} (${f})`, v[f], erlaubt);
}
const intern = emails.intern || {};
for (const [f, erlaubt] of [["betreff_probetraining", [...P_BASIS, ...P_TERMINE]], ["betreff_warteliste", P_BASIS], ["betreff_vormerkung", P_BASIS]]) {
  if (!String(intern[f] || "").trim()) fehler.push(`Interne Benachrichtigung: ${f} darf nicht leer sein.`);
  for (const m of String(intern[f] || "").matchAll(/\{([^{}]*)\}/g)) if (!erlaubt.includes(m[1].trim())) fehler.push(`Interne Benachrichtigung ${f}: unbekannter Platzhalter {${m[1]}}.`);
}
for (const [i, z] of (emails.standort_zusatz || []).entries()) {
  const wo = `Standort-Zusatz ${i + 1}`;
  if (!standortIds.has(z.standort)) fehler.push(`${wo}: Standort „${z.standort}“ gibt es nicht.`);
  if (!["probetraining", "warteliste", "vormerkung", "alle"].includes(z.mailart || "alle")) fehler.push(`${wo}: Mailart ungültig.`);
  pruefeText(wo, z.text, P_BASIS);
}

// ---------- Downloads ----------
const katIds = new Set();
for (const k of kategorien) {
  if (!/^[a-z0-9-]+$/.test(k.id || "")) fehler.push(`Download-Kategorie „${k.name}“: Kennung ungültig (nur a–z, 0–9, -).`);
  if (katIds.has(k.id)) fehler.push(`Download-Kategorie „${k.id}“ ist doppelt.`);
  katIds.add(k.id);
}
const dlIds = new Set();
for (const d of downloads.dateien || []) {
  const wo = `Download „${d.titel || d.id}“`;
  if (!/^[a-z0-9-]+$/.test(d.id || "")) fehler.push(`${wo}: Kennung fehlt oder ungültig (nur a–z, 0–9, -).`);
  if (dlIds.has(d.id)) fehler.push(`${wo}: Kennung „${d.id}“ ist doppelt.`);
  dlIds.add(d.id);
  if (!["sichtbar", "ausgeblendet", "archiviert"].includes(d.status)) fehler.push(`${wo}: Status ungültig.`);
  if (d.status !== "ausgeblendet" && !katIds.has(d.kategorie)) fehler.push(`${wo}: Kategorie „${d.kategorie}“ gibt es nicht.`);
  if (d.standort && d.standort !== "alle" && !standortIds.has(d.standort)) fehler.push(`${wo}: Standort „${d.standort}“ gibt es nicht.`);
  if (!dateiDa(d.datei)) fehler.push(`${wo}: Datei ${d.datei} wurde nicht gefunden.`);
  if (d.datum && !parseIso(d.datum)) fehler.push(`${wo}: Veranstaltungsdatum ungültig.`);
  if (d.ablaufdatum && !parseIso(d.ablaufdatum)) fehler.push(`${wo}: Ablaufdatum ungültig.`);
  if (d.archiv_ab && !parseIso(d.archiv_ab)) fehler.push(`${wo}: Datum „Automatisch ins Archiv ab“ ungültig.`);
}

// ---------- Trainer, Beiträge, Startseite, Lernvideos ----------
for (const tr of trainer.trainer || []) {
  if (!tr.name) fehler.push("Trainerteam: ein Eintrag ohne Namen.");
  if (tr.bild && !dateiDa(tr.bild)) fehler.push(`Trainer ${tr.name}: Bild ${tr.bild} wurde nicht gefunden.`);
}
for (const st of beitraege.stufen || []) {
  for (const k of ["regulaer", "tsv", "drittes"]) if (!(Number(st[k]) > 0)) fehler.push(`Mitgliedsbeiträge ${st.name}: Betrag „${k}“ fehlt.`);
}
if (beitraege.flex_abo && beitraege.flex_abo.aktiv && !(Number(beitraege.flex_abo.preis) > 0)) fehler.push("Flex-Abo: Preis fehlt.");
const h = startseite.leutkirch_hinweis || {};
if (h.aktiv && h.link && !/^\/[a-z0-9\-/]*$/.test(h.link) && !/^https:\/\//.test(h.link)) fehler.push("Startseite: Link des Hinweises ungültig (z. B. /taekwondo-leutkirch).");
const guertelIds = new Set((lernvideos.guertel || []).map(g => g.id));
if (!guertelIds.size) fehler.push("Lernvideos: Liste der Gürtelgrade fehlt.");
for (const v of lernvideos.videos || []) {
  const g = Array.isArray(v.guertel) ? v.guertel : [v.guertel];
  if (!g.filter(Boolean).length) fehler.push(`Lernvideo „${v.titel}“: keinem Gürtelgrad zugeordnet.`);
  for (const x of g.filter(Boolean)) if (!guertelIds.has(x)) fehler.push(`Lernvideo „${v.titel}“: Gürtelgrad „${x}“ gibt es nicht.`);
  if (!/^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(v.url || "")) fehler.push(`Lernvideo „${v.titel}“: kein gültiger YouTube-Link.`);
}

// ---------- Ausgabe ----------
for (const x of hinweise) console.log(`⚠ ${x}`);
if (fehler.length) {
  console.error("\nDie Website wurde NICHT aktualisiert. Bitte in Pages CMS korrigieren:\n");
  for (const f of fehler) console.error(`  ✗ ${f}`);
  console.error("");
  process.exit(1);
}
console.log(`Inhaltsprüfung: in Ordnung${STRENG ? " (strenge Prüfung für die Veröffentlichung)" : ""}.`);
