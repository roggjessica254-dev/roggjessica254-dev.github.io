// Lädt die Inhalte aus dem Ordner /content (werden im Verwaltungsbereich bearbeitet).
import downloadsData from "@content/downloads.json";
import kategorienData from "@content/download-kategorien.json";
import ferienData from "@content/ferienzeiten.json";
import lernvideosData from "@content/lernvideos.json";
import standorteData from "@content/standorte.json";
import startseiteData from "@content/startseite.json";
import beitraegeData from "@content/beitraege.json";
import trainerData from "@content/trainer.json";
import { seitenMeta } from "@shared/seiten-meta.js";
import { sortiereStandorte } from "@shared/standorte.js";

// ---------- Aktuelles ----------
type GalerieBild = { bild: string; vollstaendig?: boolean; ausschnitt?: string };
type AktuellesDatei = {
  titel: string;
  datum: string; // JJJJ-MM-TT
  ort?: string;
  vorschautext?: string;
  titelbild?: string;
  titelbild_vollstaendig?: boolean;
  titelbild_ausschnitt?: string;
  text?: string;
  galerie?: (GalerieBild | string)[];
  youtube?: ({ url: string; titel?: string } | string)[];
  entwurf?: boolean;
  archiviert?: boolean;
  standort?: string;
};

export type AktuellesPost = {
  id: string;
  title: string;
  date: string; // TT.MM.JJJJ
  sortKey: number;
  location: string;
  previewText: string;
  image: string;
  imagePosition?: string;
  imageFit?: "cover" | "contain";
  content: string;
  gallery: { src: string; fit: "cover" | "contain"; position?: string }[];
  videos: { url: string; title: string }[];
  archived: boolean;
};

function isoToGerman(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  return m ? `${m[3]}.${m[2]}.${m[1]}` : iso;
}

const aktuellesFiles = import.meta.glob<AktuellesDatei>("@content/aktuelles/*.json", {
  eager: true,
  import: "default",
});

export const aktuellesPosts: AktuellesPost[] = Object.entries(aktuellesFiles)
  .map(([path, p]) => {
    const id = path.split("/").pop()!.replace(/\.json$/, "");
    return { id, p };
  })
  .filter(({ p }) => p && p.titel && !p.entwurf)
  .map(({ id, p }) => ({
    id,
    title: p.titel,
    date: isoToGerman(p.datum),
    sortKey: new Date(p.datum).getTime() || 0,
    location: p.ort || "",
    previewText: p.vorschautext || "",
    image: p.titelbild || "",
    imagePosition: p.titelbild_ausschnitt || undefined,
    imageFit: p.titelbild_vollstaendig ? ("contain" as const) : ("cover" as const),
    content: p.text || "",
    gallery: (p.galerie || [])
      .map(g => (typeof g === "string" ? { bild: g } : g))
      .filter(g => g && g.bild)
      .map(g => ({
        src: g.bild,
        fit: g.vollstaendig ? ("contain" as const) : ("cover" as const),
        position: g.ausschnitt || undefined,
      })),
    videos: (p.youtube || [])
      .map(v => (typeof v === "string" ? { url: v } : v))
      .filter(v => v && v.url)
      .map(v => ({ url: v.url, title: v.titel || "Video auf YouTube ansehen" })),
    archived: !!p.archiviert,
  }))
  .sort((a, b) => b.sortKey - a.sortKey);

/** Für Übersicht und Startseite: veröffentlicht und nicht archiviert (neueste zuerst) */
export const aktuellesSichtbar = aktuellesPosts.filter(p => !p.archived);

// ---------- Downloads & Ferienzeiten ----------
export type DownloadStatus = "sichtbar" | "ausgeblendet" | "archiviert";
export type DownloadEintrag = {
  id: string;
  titel: string;
  beschreibung?: string;
  kategorie: string;
  standort: string; // "alle" oder Standort-ID
  datum?: string; // Veranstaltungsdatum (JJJJ-MM-TT)
  datei: string;
  status: DownloadStatus;
  ablaufdatum?: string; // ab diesem Tag automatisch ausgeblendet
  archiv_ab?: string; // ab diesem Tag automatisch im Archiv
};
export type DownloadKategorie = { id: string; name: string; beschreibung?: string };

export const downloadKategorien = kategorienData as DownloadKategorie[];
const alleDownloads = ((downloadsData.dateien || []) as DownloadEintrag[]).filter(d => d && d.titel && d.datei);

/** Heutiges Datum im Browser (JJJJ-MM-TT) – Ablaufdaten wirken ohne neues Speichern */
export function heuteIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function abgelaufen(d: DownloadEintrag) {
  return !!d.ablaufdatum && d.ablaufdatum <= heuteIso();
}

/** Auf der Website angezeigte Downloads (Status „sichtbar“, nicht abgelaufen), in der Reihenfolge aus Pages CMS */
function imArchiv(d: DownloadEintrag) {
  return d.status === "archiviert" || (d.status === "sichtbar" && !!d.archiv_ab && d.archiv_ab <= heuteIso());
}
export function sichtbareDownloads(): DownloadEintrag[] {
  return alleDownloads.filter(d => d.status === "sichtbar" && !imArchiv(d) && !abgelaufen(d));
}
/** Archivierte Downloads (eigener, eingeklappter Bereich) */
export function archivierteDownloads(): DownloadEintrag[] {
  return alleDownloads.filter(d => imArchiv(d) && !abgelaufen(d));
}
/** Jahresplaner eines Standorts (dieselbe Datei wie im Downloadbereich) */
export function jahresplanerFuer(standortId: string): DownloadEintrag | undefined {
  return sichtbareDownloads().find(d => d.kategorie === "jahresplaner" && d.standort === standortId);
}

export type FerienEintrag = { bezeichnung: string; von: string; bis?: string };
type FerienStandort = { ferien: FerienEintrag[]; weitere_ausfaelle: { datum: string; grund: string }[] };
export const ferienzeiten = {
  ueberschrift: (ferienData.ueberschrift as string) || "Ferienzeiten",
  hinweis: (ferienData.hinweis as string) || "",
  /** Trainingsfreie Ferien eines Standorts, vergangene Einträge werden automatisch ausgeblendet */
  fuer(standortId: string): FerienEintrag[] {
    const e = (ferienData as unknown as Record<string, FerienStandort>)[standortId];
    const heute = heuteIso();
    return ((e && e.ferien) || [])
      .filter(f => f && f.von && (f.bis || f.von) >= heute)
      .sort((a, b) => (a.von < b.von ? -1 : 1));
  },
};

export function datumDe(iso?: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  return m ? `${m[3]}.${m[2]}.${m[1]}` : iso || "";
}

// ---------- Lernvideos ----------
export type LernVideo = { guertel: string[]; titel: string; url: string; beschreibung?: string; sichtbar?: boolean };
export type Guertel = { id: string; name: string; aktiv: boolean };
export const guertelgrade = (lernvideosData.guertel || []) as Guertel[];
/** Sichtbare Videos in der Reihenfolge aus Pages CMS; ein Video kann mehreren Gürtelgraden zugeordnet sein */
export const lernvideos: LernVideo[] = ((lernvideosData.videos || []) as LernVideo[])
  .filter(v => v && v.titel && v.url && v.sichtbar !== false)
  .map(v => ({ ...v, guertel: Array.isArray(v.guertel) ? v.guertel : [v.guertel as unknown as string] }));

// ---------- Standorte & Trainingsgruppen ----------
export type Gruppe = {
  id: string;
  nr: string;
  name: string;
  alter_von: number;
  alter_bis: number | null;
  beginn: string;
  ende: string;
  bereiche: string[];
  voll: boolean;
  pdf: string;
};
export type StandortDaten = {
  id: string;
  name: string;
  status: "aktiv" | "geplant";
  eroeffnung_text: string;
  bundesland: string;
  trainingsort: string;
  strasse: string;
  plz: string;
  ort: string;
  trainingstag: string;
  kurzbeschreibung: string;
  beschreibung: string;
  vor_ort: string[];
  einstiegstermine: { datum: string; ersatz_zweiter_termin?: string; hinweis?: string }[];
  gruppen: Gruppe[];
};
const standortRoh = standorteData as unknown as { altershinweis: string; standorte: StandortDaten[] };
// Überall chronologisch nach Trainingstag sortiert (Leutkirch Di → Heimenkirch Do → Kißlegg Fr)
export const standortDaten = { ...standortRoh, standorte: sortiereStandorte(standortRoh.standorte) as StandortDaten[] };
export const standorte = standortDaten.standorte;
export const altershinweis = standortDaten.altershinweis;
export function standortById(id: string) {
  return standorte.find(s => s.id === id);
}

// ---------- Startseite, Beiträge, Trainer ----------
export const startseite = startseiteData as {
  leutkirch_hinweis: { aktiv: boolean; kennzeichnung: string; titel: string; text: string; button_text: string; link: string };
};
export type Beitragsstufe = { name: string; ausbildungsstand: string; regulaer: number; tsv: number; drittes: number };
export const beitraege = beitraegeData as {
  stufen: Beitragsstufe[];
  hinweis_tabelle: string;
  flex_abo: { aktiv: boolean; titel: string; frage: string; preis: number; preis_zusatz: string; beschreibung: string; kennzeichnung: string };
  anmeldegebuehr: {
    erstes: { titel: string; betrag: number; enthalten: string[] };
    weitere: { titel: string; betrag: number; text: string };
  };
};
export function euro(n: number) {
  return `${Number(n).toLocaleString("de-DE")} €`;
}
/** Flex-Abo-Text mit eingesetztem Preis ({preis} → „20 €“) */
export function flexText(text: string) {
  return String(text || "").replace(/\{preis\}/g, euro(beitraege.flex_abo.preis));
}
export type Trainer = {
  name: string;
  untertitel: string;
  bild: string;
  bild_alt: string;
  bild_ausschnitt: string;
  text: string;
  qualifikationen: string[];
  sichtbar: boolean;
};
export const trainer = ((trainerData.trainer || []) as Trainer[]).filter(t => t && t.name && t.sichtbar !== false);

// ---------- Seitentitel ----------
const META = seitenMeta({ ...standortDaten, guertel: guertelgrade }) as Record<string, { title: string; description: string }>;
export function meta(route: string) {
  return META[route] || META["/"];
}

/** Absätze aus Pages-CMS-Text (Leerzeile = neuer Absatz) */
export function absaetze(text?: string): string[] {
  return String(text || "").replace(/\r/g, "").split(/\n\s*\n/).map(t => t.trim()).filter(Boolean);
}

// ---------- YouTube ----------
export function youtubeId(url: string): string | null {
  const m =
    /(?:youtube\.com\/(?:shorts\/|watch\?v=|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(url || "");
  return m ? m[1] : null;
}

// ---------- Probetraining ----------
// Terminregeln (Einstieg, 2. Termin +7 Tage, Ersatztermine) stehen in shared/termine.js
import { pruefeTermine, offenePaare, formatDe, toIso } from "@shared/termine.js";

const geprueft = pruefeTermine(standortDaten, ferienData);

export type TerminPaar = { key: string; erstes: string; zweites: string; ersatz: boolean; hinweis?: string };

/** Buchbare Termine eines Standorts (Einstieg frühestens morgen). */
export function terminPaare(standortId: string, heute = new Date()): TerminPaar[] {
  return offenePaare(geprueft.paare, standortId, toIso(heute)).map(
    (p: { erstes: string; zweites: string; ersatz: boolean; hinweis: string }) => ({
      key: p.erstes,
      erstes: formatDe(p.erstes),
      zweites: formatDe(p.zweites),
      ersatz: p.ersatz,
      hinweis: p.hinweis || undefined,
    })
  );
}
