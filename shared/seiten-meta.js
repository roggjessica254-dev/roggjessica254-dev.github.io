// Seitentitel und Meta-Beschreibungen aller Seiten – zentral an einer Stelle.
// Der Build schreibt sie zusätzlich fest in jede Unterseite (wichtig für Google).
// Standortnamen, Altersangaben und Wochentage kommen automatisch aus content/standorte.json.
import { aufzaehlung, standortNamen, mindestalter, istGeplant, sortiereStandorte } from "./standorte.js";

const MARKE = "Jessi's Taekwondoschule";

export function seitenMeta(rohdaten) {
  const daten = { ...rohdaten, standorte: sortiereStandorte(rohdaten.standorte) };
  const alle = aufzaehlung(standortNamen(daten));
  const kinderAb = mindestalter(daten, "kinder");
  const jugendStandorte = aufzaehlung(standortNamen(daten, "jugendliche"));
  const erwachseneStandorte = aufzaehlung(standortNamen(daten, "erwachsene"));

  const meta = {
    "/": {
      title: `Taekwondo im Allgäu – ${alle} | ${MARKE}`,
      description: `Taekwondo für Kinder, Jugendliche und Erwachsene in ${alle}. Kostenloses Probetraining. Geleitet von Jessica Rogg, 4. DAN.`,
    },
    "/kinder-taekwondo": {
      title: `Kinder-Taekwondo ab ${kinderAb} Jahren – ${alle} | ${MARKE}`,
      description: `Taekwondo für Kinder in ${alle}: altersgerechte Gruppen, Selbstbehauptung, Technik und das Gürtelsystem als Motivation. Jetzt kostenloses Probetraining vereinbaren.`,
    },
    "/jugendliche": {
      title: `Taekwondo für Jugendliche – ${jugendStandorte} | ${MARKE}`,
      description: `Taekwondo für Jugendliche in ${jugendStandorte}. Fitness, Selbstverteidigung, mentale Stärke und Teamgeist. Jetzt Probetraining vereinbaren.`,
    },
    "/erwachsene": {
      title: `Taekwondo für Erwachsene in ${erwachseneStandorte} | ${MARKE}`,
      description: `Taekwondo für Erwachsene in ${erwachseneStandorte}. Fitness, Selbstverteidigung, mentale Stärke und Gemeinschaft. Einstieg jederzeit möglich.`,
    },
    "/probetraining": {
      title: `Kostenloses Probetraining – ${MARKE}`,
      description: `Jetzt kostenloses Probetraining buchen: Taekwondo in ${alle}. Zwei Probetrainings, unverbindlich.`,
    },
    "/ueber-uns": {
      title: `Über uns & Trainerteam | ${MARKE}`,
      description: "Lernen Sie Jessica Rogg (4. DAN) und das Trainerteam kennen: Qualifikationen, Erfahrung und die Philosophie hinter Jessi's Taekwondoschule.",
    },
    "/mitgliedsbeitraege": {
      title: `Mitgliedsbeiträge & Gebühren | ${MARKE}`,
      description: "Übersicht der monatlichen Beiträge für Anfänger und Fortgeschrittene, Flex-Abo und Anmeldegebühr.",
    },
    "/downloads": {
      title: `Ferienzeiten & Downloads | ${MARKE}`,
      description: `Trainingsfreie Ferienzeiten für ${alle}, Jahresplaner und weitere Dokumente zum Herunterladen.`,
    },
    "/lernvideos": {
      title: `Lernvideos nach Gürtelgrad | ${MARKE}`,
      description: "Lernvideos zur Vorbereitung auf die nächste Gürtelprüfung – sortiert nach Gürtelgrad.",
    },
    "/faq": {
      title: `Häufige Fragen (FAQ) | ${MARKE}`,
      description: `Antworten auf häufige Fragen zu Taekwondo: Alter, Vorkenntnisse, Probetraining, Beiträge und unsere Standorte ${alle}.`,
    },
    "/kontakt": {
      title: `Kontakt | ${MARKE}`,
      description: `Kontakt zu Jessi's Taekwondoschule per Telefon oder E-Mail. Standorte in ${alle}.`,
    },
    "/aktuelles": {
      title: `Aktuelles | ${MARKE}`,
      description: "Berichte von Gürtelprüfungen, Wettkämpfen, Zeltlager und Veranstaltungen.",
    },
    "/schulprojekte": {
      title: `Schulprojekte | ${MARKE}`,
      description: "Taekwondo-Projekte für Schulen und Kindergärten mit Jessi's Taekwondoschule.",
    },
    "/impressum": { title: `Impressum | ${MARKE}`, description: `Impressum von ${MARKE}.` },
    "/datenschutz": { title: `Datenschutz | ${MARKE}`, description: `Datenschutzerklärung von ${MARKE}.` },
    "/danke": { title: `Vielen Dank | ${MARKE}`, description: "Vielen Dank für deine Anmeldung." },
  };

  for (const g of daten.guertel || []) {
    meta[`/lernvideos/${g.id}`] = {
      title: `Lernvideos ${g.name} | ${MARKE}`,
      description: `Lernvideos für den ${g.name}: Vorbereitung auf die nächste Gürtelprüfung, für das Training zu Hause.`,
    };
  }

  for (const s of daten.standorte || []) {
    const zeiten = (s.gruppen || []).length ? `jeden ${s.trainingstag}` : "";
    meta[`/taekwondo-${s.id}`] = istGeplant(s)
      ? {
          title: `Taekwondo in ${s.ort} – neuer Standort | ${MARKE}`,
          description: `Neu: Taekwondo in ${s.ort} im ${s.trainingsort}, ${s.strasse}. Training ${zeiten} für Kinder und Jugendliche. Eröffnung geplant: ${s.eroeffnung_text}. Jetzt unverbindlich vormerken.`,
        }
      : {
          title: `Taekwondo in ${s.name} – Trainingszeiten & Probetraining | ${MARKE}`,
          description: `Taekwondo in ${s.name}: ${s.trainingsort}, ${s.strasse}. Training ${zeiten}. Kostenloses Probetraining für Kinder, Jugendliche${(s.gruppen || []).some(g => (g.bereiche || []).includes("erwachsene")) ? " und Erwachsene" : ""}.`,
        };
  }
  return meta;
}
