// Terminregeln für das Probetraining – gemeinsam genutzt von Formular und Build-Prüfung.
//
// Regeln:
// - Pro Standort werden nur Einstiegstermine freigegeben (gelten für alle Kurse des Standorts).
// - Der 2. Termin ist automatisch 7 Kalendertage später, außer es ist ein Ersatztermin eingetragen.
// - Das System verschiebt nie selbst: Fällt der 2. Termin aus und fehlt ein Ersatz, ist das ein Fehler.

export const WOCHENTAGE = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];

/** "2027-01-07" → Date (lokal, 00:00) oder null */
export function parseIso(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || "").trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getMonth() === Number(m[2]) - 1 ? d : null;
}

/** "24.12.2026" → "2026-12-24" oder null */
export function deToIso(s) {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(s || "").trim());
  if (!m) return null;
  return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

export function toIso(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function plusTage(iso, n) {
  const d = parseIso(iso);
  return toIso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
}

export function formatDe(iso) {
  const d = parseIso(iso);
  if (!d) return iso;
  return `${WOCHENTAGE[d.getDay()]}, ${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
}

/** Alle Tage von "von" bis "bis" (ISO), "bis" leer = nur ein Tag */
export function tageImZeitraum(von, bis) {
  const start = parseIso(von);
  if (!start) return [];
  const ende = parseIso(bis) || start;
  const tage = [];
  for (let d = new Date(start); d <= ende && tage.length < 400; d.setDate(d.getDate() + 1)) tage.push(toIso(d));
  return tage;
}

/** Ausfalltage eines Standorts: alle Ferientage + weitere Ausfälle (z. B. Prüfungen, Zeltlager) */
export function ausfalltage(ferien, standortId) {
  const eintrag = (ferien && ferien[standortId]) || {};
  const tage = new Set();
  for (const f of eintrag.ferien || []) for (const t of tageImZeitraum(f && f.von, f && f.bis)) tage.add(t);
  for (const a of eintrag.weitere_ausfaelle || []) if (a && parseIso(a.datum)) tage.add(a.datum);
  return tage;
}

/**
 * Prüft die Termine aller Standorte.
 * Rückgabe: { fehler: string[], hinweise: string[], paare: { [standort]: Paar[] } }
 * Paar = { erstes, zweites, ersatz: boolean, hinweis }
 */
export function pruefeTermine(config, ferien) {
  const fehler = [];
  const hinweise = [];
  const paare = {};

  for (const st of (config && config.standorte) || []) {
    const name = st.name || "(ohne Namen)";
    const sid = st.id || name;
    const wochentag = WOCHENTAGE.indexOf(String(st.trainingstag || "").trim());
    if (wochentag < 0) fehler.push(`${name}: Bitte einen Trainingstag auswählen.`);
    if (!String(st.strasse || "").trim() || !String(st.ort || "").trim()) fehler.push(`${name}: Bitte die Trainingsadresse eintragen.`);

    const ausfall = ausfalltage(ferien, sid);
    const gesehen = new Set();
    const liste = [];

    for (const t of st.einstiegstermine || []) {
      const erstes = String((t && t.datum) || "").trim();
      if (!erstes) continue;
      if (!parseIso(erstes)) {
        fehler.push(`${name}: Ungültiges Datum „${erstes}“.`);
        continue;
      }
      if (gesehen.has(erstes)) {
        hinweise.push(`${name}: ${formatDe(erstes)} ist doppelt eingetragen und zählt nur einmal.`);
        continue;
      }
      gesehen.add(erstes);
      liste.push({ erstes, ersatzRoh: String((t && t.ersatz_zweiter_termin) || "").trim(), hinweis: String((t && t.hinweis) || "").trim() });
    }

    const einstiege = new Set(liste.map(t => t.erstes));
    const ergebnis = [];

    for (const t of liste) {
      const { erstes, ersatzRoh, hinweis } = t;
      const d = parseIso(erstes);
      let ok = true;

      if (wochentag >= 0 && d.getDay() !== wochentag) {
        fehler.push(`${name}: ${formatDe(erstes)} ist kein ${WOCHENTAGE[wochentag]} (Trainingstag des Standorts).`);
        ok = false;
      }
      if (ausfall.has(erstes)) {
        fehler.push(`${name}: Am ${formatDe(erstes)} fällt das Training laut Ferienliste aus. Bitte diesen Einstiegstermin entfernen.`);
        ok = false;
      }

      const regulaer = plusTage(erstes, 7);
      let zweites = regulaer;
      let ersatz = false;

      if (ersatzRoh) {
        if (!parseIso(ersatzRoh)) {
          fehler.push(`${name}: Ersatztermin „${ersatzRoh}“ zum Einstieg ${formatDe(erstes)} ist ungültig.`);
          ok = false;
        } else if (ersatzRoh <= erstes) {
          fehler.push(`${name}: Der Ersatztermin ${formatDe(ersatzRoh)} liegt nicht nach dem Einstieg ${formatDe(erstes)}.`);
          ok = false;
        } else if (ausfall.has(ersatzRoh)) {
          fehler.push(`${name}: Am Ersatztermin ${formatDe(ersatzRoh)} fällt das Training laut Ferienliste aus.`);
          ok = false;
        } else if (einstiege.has(ersatzRoh)) {
          fehler.push(`${name}: Der Ersatztermin ${formatDe(ersatzRoh)} ist gleichzeitig ein Einstiegstermin.`);
          ok = false;
        } else {
          zweites = ersatzRoh;
          ersatz = true;
          if (!ausfall.has(regulaer)) {
            hinweise.push(`${name}: Für den Einstieg ${formatDe(erstes)} gilt der Ersatztermin ${formatDe(ersatzRoh)}, obwohl der reguläre 2. Termin ${formatDe(regulaer)} nicht als Ausfall markiert ist.`);
          }
        }
      } else if (ausfall.has(regulaer)) {
        fehler.push(`${name}: Der 2. Termin zum Einstieg ${formatDe(erstes)} wäre der ${formatDe(regulaer)} – an dem Tag fällt das Training aus. Bitte einen Ersatztermin eintragen.`);
        ok = false;
      }

      if (einstiege.has(regulaer) && !ersatz) {
        fehler.push(`${name}: ${formatDe(regulaer)} ist als Einstieg freigegeben, ist aber der 2. Termin zum Einstieg ${formatDe(erstes)}. Bitte einen der beiden entfernen.`);
        ok = false;
      }

      if (ok) ergebnis.push({ erstes, zweites, ersatz, hinweis });
    }

    ergebnis.sort((a, b) => (a.erstes < b.erstes ? -1 : 1));
    paare[sid] = ergebnis;
  }

  return { fehler, hinweise, paare };
}

/** Buchbare Paare eines Standorts: Einstieg frühestens morgen (Buchungsschluss am Vortag) */
export function offenePaare(paare, standortId, heuteIso) {
  return ((paare && paare[standortId]) || []).filter(p => p.erstes > heuteIso);
}
