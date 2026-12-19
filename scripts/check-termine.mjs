// Prüft vor jedem Build die Probetraining-Termine. Bei Widersprüchen bricht der Build ab:
// die bisherige Website bleibt online und GitHub meldet den Fehler per E-Mail.
import fs from "node:fs";
import path from "node:path";
import { pruefeTermine } from "../shared/termine.js";

const root = path.resolve(import.meta.dirname, "..");
const lies = f => JSON.parse(fs.readFileSync(path.join(root, "content", f), "utf8"));
const config = lies("probetraining.json");
const ferien = lies("ferienzeiten.json");
const emails = lies("emails.json");

const { fehler, hinweise } = pruefeTermine(config, ferien);

// Mailvorlagen prüfen
const ERLAUBT = ["anrede", "vorname", "nachname", "erziehungsberechtigter", "standort", "adresse", "kurs", "trainingszeit", "termin1", "termin2", "buchungsdetails"];
const pruefeText = (wo, text) => {
  for (const m of String(text || "").matchAll(/\{([^{}]*)\}/g)) {
    if (!ERLAUBT.includes(m[1].trim())) fehler.push(`Mailvorlage ${wo}: unbekannter Platzhalter {${m[1]}}. Erlaubt: ${ERLAUBT.map(p => `{${p}}`).join(", ")}`);
  }
};
const pdfDa = (wo, p) => {
  if (!p) return;
  const datei = path.join(root, "client", "public", String(p).replace(/^\//, ""));
  if (!fs.existsSync(datei)) fehler.push(`Mailvorlage ${wo}: PDF ${p} wurde nicht gefunden.`);
  else if (fs.statSync(datei).size > 15 * 1024 * 1024) fehler.push(`Mailvorlage ${wo}: PDF ${p} ist größer als 15 MB.`);
};
if (!String(emails.absendername || "").trim()) fehler.push("Mailvorlagen: Absendername fehlt.");
if (/[<>"@]/.test(emails.absendername || "")) fehler.push("Mailvorlagen: Der Absendername darf keine Zeichen < > \" @ enthalten.");
if (!emails.standard_pdf) fehler.push("Mailvorlagen: Standard-PDF fehlt.");
pdfDa("Standard", emails.standard_pdf);
for (const art of ["bestaetigung", "warteliste"]) {
  if (!emails[art] || !String(emails[art].betreff || "").trim() || !String(emails[art].text || "").trim()) fehler.push(`Mailvorlage ${art}: Betreff und Text dürfen nicht leer sein.`);
  pruefeText(art, emails[art] && emails[art].text);
  pruefeText(`${art} (Betreff)`, emails[art] && emails[art].betreff);
}
const standorte = (config.standorte || []).map(s => s.name);
for (const [i, a] of (emails.abweichungen || []).entries()) {
  const wo = `Abweichung ${i + 1}`;
  if (!standorte.includes(a.standort)) fehler.push(`${wo}: Standort „${a.standort}“ gibt es nicht.`);
  else if (a.kurs && !config.standorte.find(s => s.name === a.standort).kurse.some(k => k.name === a.kurs)) fehler.push(`${wo}: Kurs „${a.kurs}“ gibt es in ${a.standort} nicht.`);
  pruefeText(wo, a.text);
  pruefeText(`${wo} (Betreff)`, a.betreff);
  pdfDa(wo, a.pdf);
}

for (const h of hinweise) console.log(`Hinweis: ${h}`);
if (fehler.length) {
  console.error("\nDie Website wurde NICHT aktualisiert. Bitte in Pages CMS korrigieren:\n");
  for (const f of fehler) console.error(`  ✗ ${f}`);
  console.error("");
  process.exit(1);
}
console.log("Termine und Mailvorlagen: in Ordnung.");
