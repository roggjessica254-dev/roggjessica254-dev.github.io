// Gemeinsame Hilfsfunktionen für Standorte und Trainingsgruppen.
// Genutzt von den Seiten (Browser) und vom Build (Seitentitel, Sitemap, Prüfungen).
// Alle Angaben kommen aus content/standorte.json (in Pages CMS: „Standorte & Trainingsgruppen“).

export const BEREICHE = ["kinder", "jugendliche", "erwachsene"];

const WOCHENTAG_REIHENFOLGE = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];

/** Standorte chronologisch nach Trainingstag (Mo → So), Gruppen nach Beginn – überall auf der Website gleich */
export function sortiereStandorte(liste) {
  return [...(liste || [])]
    .map(s => ({ ...s, gruppen: [...(s.gruppen || [])].sort((a, b) => String(a.beginn).localeCompare(String(b.beginn))) }))
    .sort((a, b) => {
      const ta = WOCHENTAG_REIHENFOLGE.indexOf(a.trainingstag), tb = WOCHENTAG_REIHENFOLGE.indexOf(b.trainingstag);
      return (ta < 0 ? 99 : ta) - (tb < 0 ? 99 : tb) || String(a.name).localeCompare(String(b.name), "de");
    });
}

export function pfad(standort) {
  return `/taekwondo-${standort.id}`;
}

export function istGeplant(standort) {
  return standort && standort.status === "geplant";
}

export function adresseZeile(standort) {
  return `${standort.strasse}, ${standort.plz} ${standort.ort}`;
}

export function adresseVoll(standort) {
  return `${standort.trainingsort}, ${adresseZeile(standort)}`;
}

export function mapsLink(standort) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(adresseZeile(standort))}`;
}

export function zeitText(gruppe) {
  return gruppe.beginn && gruppe.ende ? `${gruppe.beginn} – ${gruppe.ende} Uhr` : "";
}

export function alterText(gruppe) {
  const von = Number(gruppe.alter_von);
  const bis = gruppe.alter_bis === null || gruppe.alter_bis === "" || gruppe.alter_bis === undefined ? null : Number(gruppe.alter_bis);
  if (bis === null) return `ab ${von} Jahren`;
  return `${von}–${bis} Jahre`;
}

/** "Heimenkirch, Kißlegg und Leutkirch" */
export function aufzaehlung(namen) {
  const n = namen.filter(Boolean);
  if (n.length <= 1) return n.join("");
  return `${n.slice(0, -1).join(", ")} und ${n.at(-1)}`;
}

/** Standorte mit ihren Gruppen für einen Bereich (kinder / jugendliche / erwachsene) */
export function gruppenNachBereich(daten, bereich) {
  return (daten.standorte || [])
    .map(s => ({ standort: s, gruppen: (s.gruppen || []).filter(g => (g.bereiche || []).includes(bereich)) }))
    .filter(x => x.gruppen.length > 0);
}

/** Niedrigstes Einstiegsalter eines Bereichs (optional nur aktive Standorte) */
export function mindestalter(daten, bereich, nurAktiv = false) {
  const alter = gruppenNachBereich(daten, bereich)
    .filter(x => !nurAktiv || !istGeplant(x.standort))
    .flatMap(x => x.gruppen.map(g => Number(g.alter_von)))
    .filter(n => !Number.isNaN(n));
  return alter.length ? Math.min(...alter) : null;
}

export function standortNamen(daten, bereich) {
  const liste = bereich ? gruppenNachBereich(daten, bereich).map(x => x.standort) : daten.standorte || [];
  return liste.map(s => s.name);
}

export function findeGruppe(daten, gruppenId) {
  for (const s of daten.standorte || []) {
    const g = (s.gruppen || []).find(x => x.id === gruppenId);
    if (g) return { standort: s, gruppe: g };
  }
  return null;
}
