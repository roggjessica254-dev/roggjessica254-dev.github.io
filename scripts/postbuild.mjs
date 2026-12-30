// Nach dem Vite-Build:
// - für jede Adresse eine eigene index.html mit passendem Seitentitel, Beschreibung und Standortdaten (Google)
//   (GitHub Pages kennt keine SPA-Weiterleitung, außerdem lesen Suchmaschinen so die richtigen Titel)
// - Sitemap und robots.txt
// - Einstellungen für den Mail-Helfer (probetraining-config.json)
// - dauerhafte Download-Links /download/<id>/ (zeigen immer auf die aktuelle Datei)
import fs from "node:fs";
import path from "node:path";
import { pruefeTermine } from "../shared/termine.js";
import { seitenMeta } from "../shared/seiten-meta.js";
import { pfad, istGeplant, adresseZeile, zeitText } from "../shared/standorte.js";

const root = path.resolve(import.meta.dirname, "..");
const dist = process.env.DIST_DIR || path.join(root, "dist");
const BASIS = "https://www.jessistaekwondoschule.de";
// Indexierungsschutz: Solange INDEXIERUNG nicht ausdrücklich „erlauben“ ist (GitHub → Settings → Variables),
// erhält jede Seite „noindex“ und robots.txt sperrt alles. So landet die Vorschau (github.io) nicht bei Google.
// Erst beim Go-live mit der eigenen Domain auf „erlauben“ setzen.
const INDEXIERUNG = process.env.INDEXIERUNG === "erlauben";
// Seiten, deren Inhalt unter einer anderen Adresse liegt → Canonical dorthin
const CANONICAL_ZIEL = { "/jugendliche-erwachsene": "/jugendliche" };
const lies = f => JSON.parse(fs.readFileSync(path.join(root, "content", f), "utf8"));
const indexHtml = fs.readFileSync(path.join(dist, "index.html"), "utf8");

const standortDaten = lies("standorte.json");
const lernvideos = lies("lernvideos.json");
const META = seitenMeta({ ...standortDaten, guertel: lernvideos.guertel || [] });

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// ---------- Strukturierte Daten (schema.org) ----------
function standortLd(s) {
  return {
    "@type": "SportsActivityLocation",
    name: `Jessi's Taekwondoschule ${s.name}`,
    url: `${BASIS}${pfad(s)}`,
    telephone: "+491629277072",
    email: "info@jessistaekwondoschule.de",
    address: { "@type": "PostalAddress", streetAddress: s.strasse, postalCode: s.plz, addressLocality: s.ort, addressCountry: "DE" },
    ...(istGeplant(s)
      ? { description: `Taekwondo in ${s.ort} im ${s.trainingsort}. Eröffnung geplant: ${s.eroeffnung_text}.` }
      : { description: `Taekwondo in ${s.name} im ${s.trainingsort}, ${adresseZeile(s)}.` }),
  };
}
const organisation = {
  "@context": "https://schema.org",
  "@type": "SportsOrganization",
  name: "Jessi's Taekwondoschule",
  url: BASIS,
  telephone: "+491629277072",
  email: "info@jessistaekwondoschule.de",
  founder: { "@type": "Person", name: "Jessica Rogg", jobTitle: "Taekwondo-Trainerin, 4. DAN" },
  location: standortDaten.standorte.map(standortLd),
};

function seite(route, ld) {
  const m = META[route] || META["/"];
  let html = indexHtml
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(m.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${esc(m.description)}" />`)
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify(ld)}</script>`);
  const ziel = CANONICAL_ZIEL[route] || (route.startsWith("/lernvideos/") && !aktiveGuertel.has(route) ? "/lernvideos" : route);
  const canonical = `<link rel="canonical" href="${BASIS}${ziel === "/" ? "/" : ziel}" />`;
  html = html.replace("</head>", `    ${canonical}\n  </head>`);
  if (!INDEXIERUNG || route === "/danke") html = html.replace("</head>", `    <meta name="robots" content="noindex" />\n  </head>`);
  return html;
}

function schreibe(route, html) {
  const dir = route === "/" ? dist : path.join(dist, route.slice(1));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), html);
}

// ---------- Seiten ----------
const routes = [
  "/kinder-taekwondo", "/jugendliche", "/erwachsene", "/jugendliche-erwachsene", "/probetraining",
  ...standortDaten.standorte.map(pfad),
  "/ueber-uns", "/mitgliedsbeitraege", "/downloads", "/schulprojekte", "/faq", "/kontakt",
  "/impressum", "/datenschutz", "/danke", "/aktuelles", "/lernvideos",
  // Dauerhafte Direktlinks je Gürtelgrad (auch noch nicht freigeschaltete – sie zeigen dann die Übersicht)
  ...(lernvideos.guertel || []).map(g => `/lernvideos/${g.id}`),
];
const aktiveGuertel = new Set((lernvideos.guertel || []).filter(g => g.aktiv).map(g => `/lernvideos/${g.id}`));

// Aktuelles: nur veröffentlichte Beiträge (Entwürfe erhalten keine Seite)
const newsDir = path.join(root, "content", "aktuelles");
const news = [];
for (const file of fs.readdirSync(newsDir)) {
  if (!file.endsWith(".json")) continue;
  const p = JSON.parse(fs.readFileSync(path.join(newsDir, file), "utf8"));
  if (p.entwurf || !p.titel) continue;
  const route = `/aktuelles/${file.slice(0, -5)}`;
  META[route] = { title: `${p.titel} | Jessi's Taekwondoschule`, description: p.vorschautext || META["/aktuelles"].description };
  routes.push(route);
  if (!p.archiviert) news.push(route);
}

schreibe("/", seite("/", organisation));
for (const r of routes) {
  const s = standortDaten.standorte.find(x => pfad(x) === r);
  schreibe(r, seite(r, s ? { "@context": "https://schema.org", ...standortLd(s) } : organisation));
}
fs.writeFileSync(path.join(dist, "404.html"), seite("/", organisation));

// ---------- Einstellungen für den Mail-Helfer ----------
const { paare } = pruefeTermine(standortDaten, lies("ferienzeiten.json"));
fs.writeFileSync(
  path.join(dist, "probetraining-config.json"),
  JSON.stringify({
    erstellt: new Date().toISOString(),
    standorte: standortDaten.standorte.map(s => ({
      id: s.id,
      name: s.name,
      status: s.status,
      trainingstag: s.trainingstag,
      adresse: `${s.trainingsort}, ${adresseZeile(s)}`,
      trainingsort: s.trainingsort || "",
      strasse: s.strasse || "",
      plz: s.plz || "",
      ort: s.ort || "",
      eroeffnung: s.eroeffnung_text || "",
      gruppen: (s.gruppen || []).map(g => ({
        id: g.id,
        name: g.name,
        mail_bezeichnung: g.mail_bezeichnung || "",
        alter_von: g.alter_von ?? null,
        alter_bis: g.alter_bis ?? null,
        beginn: g.beginn,
        ende: g.ende,
        zeit: zeitText(g),
        voll: !!g.voll,
        // Nur eintragen, wenn die Datei wirklich im Build liegt – sonst ist die Gruppe nicht buchbar (nie eine Ersatzdatei)
        pdf: g.pdf && fs.existsSync(path.join(dist, g.pdf.replace(/^\//, ""))) ? g.pdf : "",
      })),
      paare: istGeplant(s) ? [] : paare[s.id] || [],
    })),
    emails: lies("emails.json"),
  })
);

// ---------- Dauerhafte Download-Links ----------
// /download/<id>/ leitet immer auf die aktuell hinterlegte Datei weiter – auch nach einem Austausch.
const downloads = lies("downloads.json").dateien || [];
let weiterleitungen = 0;
for (const d of downloads) {
  if (!d.id || !d.datei || d.status === "ausgeblendet") continue;
  const ziel = esc(d.datei);
  const dir = path.join(dist, "download", d.id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, "index.html"),
    `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=${ziel}"><link rel="canonical" href="${BASIS}${ziel}"><title>${esc(d.titel)}</title></head><body><p><a href="${ziel}">${esc(d.titel)} herunterladen</a></p></body></html>`
  );
  weiterleitungen++;
}

// Alte PDF-Links (/manus-storage/...) weiter erreichbar halten, z. B. aus älteren E-Mails
const files = path.join(dist, "files");
const legacy = path.join(dist, "manus-storage");
fs.mkdirSync(legacy, { recursive: true });
for (const f of fs.readdirSync(files)) {
  if (f.toLowerCase().endsWith(".pdf")) fs.copyFileSync(path.join(files, f), path.join(legacy, f));
}

// ---------- Sitemap ----------
const sitemapRoutes = ["/", ...routes.filter(r =>
  !["/danke", "/jugendliche-erwachsene"].includes(r) &&
  (!r.startsWith("/aktuelles/") || news.includes(r)) &&
  (!r.startsWith("/lernvideos/") || aktiveGuertel.has(r))
)];
fs.writeFileSync(
  path.join(dist, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapRoutes
    .map(u => `  <url><loc>${BASIS}${u === "/" ? "/" : u}</loc></url>`)
    .join("\n")}\n</urlset>\n`
);
fs.writeFileSync(
  path.join(dist, "robots.txt"),
  INDEXIERUNG
    ? `User-agent: *\nAllow: /\nDisallow: /danke\nSitemap: ${BASIS}/sitemap.xml\n`
    : `# Vorschau – Indexierung gesperrt (Variable INDEXIERUNG nicht auf „erlauben“)\nUser-agent: *\nDisallow: /\n`
);

console.log(INDEXIERUNG ? "Indexierung: ERLAUBT" : "Indexierung: gesperrt (Vorschau)");
console.log(`Postbuild: ${routes.length + 1} Seiten, ${weiterleitungen} Download-Links, Sitemap mit ${sitemapRoutes.length} Adressen.`);
