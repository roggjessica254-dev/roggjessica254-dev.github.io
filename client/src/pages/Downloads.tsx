import SEOHead from "@/components/SEOHead";
import { FadeIn, SectionHeading } from "@/components/SectionComponents";
import {
  standorte,
  ferienzeiten,
  jahresplanerFuer,
  sichtbareDownloads,
  archivierteDownloads,
  downloadKategorien,
  standortById,
  datumDe,
  meta,
  type DownloadEintrag,
} from "@/lib/content";
import { Download, FileText, Calendar, CalendarOff, MapPin, Archive, ChevronDown } from "lucide-react";

// Inhalte: Pages CMS → „Ferienzeiten“, „Downloads“ und „Download-Kategorien“.
// Reihenfolge der Ferienspalten laut Vorgabe; weitere Standorte werden hinten angehängt.
const FERIEN_REIHENFOLGE = ["leutkirch", "heimenkirch", "kisslegg"];
const ferienStandorte = [
  ...FERIEN_REIHENFOLGE.map(id => standorte.find(s => s.id === id)).filter(Boolean),
  ...standorte.filter(s => !FERIEN_REIHENFOLGE.includes(s.id)),
] as typeof standorte;

function zeitraum(von: string, bis?: string) {
  return bis && bis !== von ? `${datumDe(von)} – ${datumDe(bis)}` : datumDe(von);
}

function standortLabel(id: string) {
  if (!id || id === "alle") return "Alle Standorte";
  return standortById(id)?.name ?? id;
}

function DownloadKarte({ d }: { d: DownloadEintrag }) {
  return (
    <div className="bg-white rounded-lg p-5 sm:p-6 border border-gray-200 shadow-sm flex flex-col h-full hover:border-tkd-cyan/40 transition-colors">
      <div className="flex items-start gap-3 mb-3">
        <FileText className="w-6 h-6 text-tkd-cyan shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <h4 className="text-base sm:text-lg font-heading font-bold text-gray-900 leading-snug">{d.titel}</h4>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-500">
            <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{standortLabel(d.standort)}</span>
            {d.datum && <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />{datumDe(d.datum)}</span>}
          </div>
        </div>
      </div>
      {d.beschreibung && <p className="text-gray-600 text-sm leading-relaxed mb-4 flex-1">{d.beschreibung}</p>}
      <a
        href={d.datei}
        target="_blank"
        rel="noopener"
        className="mt-auto inline-flex items-center justify-center gap-2 w-full py-3 bg-tkd-cyan text-tkd-navy font-heading font-bold rounded-md hover:opacity-90 transition-opacity"
      >
        <Download className="w-4 h-4" />
        PDF herunterladen
      </a>
    </div>
  );
}

export default function Downloads() {
  const sichtbar = sichtbareDownloads();
  const archiv = archivierteDownloads();
  const bekannte = new Set(downloadKategorien.map(k => k.id));
  const gruppen = [
    ...downloadKategorien.map(k => ({ id: k.id, name: k.name, beschreibung: k.beschreibung, dateien: sichtbar.filter(d => d.kategorie === k.id) })),
    { id: "weitere", name: "Weitere Dokumente", beschreibung: "", dateien: sichtbar.filter(d => !bekannte.has(d.kategorie)) },
  ].filter(g => g.dateien.length > 0); // leere Kategorien werden automatisch ausgeblendet

  return (
    <div className="min-h-screen">
      <SEOHead title={meta("/downloads").title} description={meta("/downloads").description} />

      {/* Hero */}
      <section className="relative py-32 overflow-hidden">
        <div className="absolute inset-0 bg-tkd-navy" />
        <div className="container relative z-10">
          <FadeIn>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-heading font-extrabold text-white leading-tight">
              Ferienzeiten & <span className="text-tkd-cyan">Downloads</span>
            </h1>
            <p className="mt-4 text-lg md:text-xl text-white/70 max-w-2xl">
              Trainingsfreie Zeiten an allen Standorten, Jahresplaner und wichtige Dokumente auf einen Blick.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#ferienzeiten" className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-tkd-cyan/40 text-tkd-cyan text-sm font-semibold hover:bg-tkd-cyan/10">
                <CalendarOff className="w-4 h-4" /> Ferienzeiten
              </a>
              <a href="#downloads" className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-tkd-cyan/40 text-tkd-cyan text-sm font-semibold hover:bg-tkd-cyan/10">
                <Download className="w-4 h-4" /> Downloads
              </a>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* A. Ferienzeiten */}
      <section id="ferienzeiten" className="py-20 lg:py-28 scroll-mt-20" style={{ backgroundColor: "#142640" }}>
        <div className="container">
          <FadeIn>
            <SectionHeading title={ferienzeiten.ueberschrift} subtitle="Trainingsfreie Ferientermine je Standort" light />
          </FadeIn>
          <div className="grid gap-6 md:grid-cols-3 max-w-6xl mx-auto">
            {ferienStandorte.map((s, i) => {
              const liste = ferienzeiten.fuer(s.id);
              const planer = jahresplanerFuer(s.id);
              return (
                <FadeIn key={s.id} delay={0.1 * i}>
                  <div className="bg-white/5 rounded-lg p-6 border border-white/10 h-full flex flex-col">
                    <h3 className="text-2xl font-heading font-bold text-white">{s.name}</h3>
                    <p className="text-xs text-white/50 mb-5">{s.bundesland}</p>
                    <div className="flex-1">
                      {liste.length > 0 ? (
                        <ul className="space-y-3">
                          {liste.map((f, k) => (
                            <li key={k} className="flex flex-col gap-0.5 pb-3 border-b border-white/10 last:border-0">
                              <span className="text-tkd-cyan font-semibold text-sm">{zeitraum(f.von, f.bis)}</span>
                              <span className="text-white/75 text-sm">{f.bezeichnung}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-white/60 text-sm">Die Ferienzeiten für {s.name} werden in Kürze ergänzt.</p>
                      )}
                    </div>
                    {planer ? (
                      <a
                        href={planer.datei}
                        target="_blank"
                        rel="noopener"
                        className="mt-6 inline-flex items-center justify-center gap-2 w-full py-3 bg-tkd-cyan text-tkd-navy font-heading font-bold rounded-md hover:opacity-90 transition-opacity"
                      >
                        <Download className="w-4 h-4" /> Jahresplaner {s.name}
                      </a>
                    ) : (
                      <span className="mt-6 inline-flex items-center justify-center gap-2 w-full py-3 border border-white/15 text-white/50 text-sm font-semibold rounded-md">
                        Jahresplaner {s.name} folgt
                      </span>
                    )}
                  </div>
                </FadeIn>
              );
            })}
          </div>
          {ferienzeiten.hinweis && (
            <p className="mt-10 max-w-3xl mx-auto text-center text-white/70 leading-relaxed">{ferienzeiten.hinweis}</p>
          )}
        </div>
      </section>

      {/* B. Allgemeine Downloads */}
      <section id="downloads" className="py-20 lg:py-28 scroll-mt-20" style={{ backgroundColor: "#F1F7F6" }}>
        <div className="container max-w-6xl">
          <FadeIn>
            <SectionHeading title="Downloads" subtitle="Dokumente nach Kategorie" />
          </FadeIn>
          {gruppen.length === 0 && <p className="text-center text-gray-600">Aktuell stehen keine Dokumente zum Download bereit.</p>}
          <div className="space-y-12">
            {gruppen.map(g => (
              <div key={g.id}>
                <h3 className="text-2xl font-heading font-bold text-gray-900 mb-1">{g.name}</h3>
                {g.beschreibung && <p className="text-gray-600 text-sm mb-4">{g.beschreibung}</p>}
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-4">
                  {g.dateien.map(d => (
                    <DownloadKarte key={d.id} d={d} />
                  ))}
                </div>
              </div>
            ))}
          </div>

          {archiv.length > 0 && (
            <details className="group mt-14 rounded-lg border border-gray-200 bg-white">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 font-heading font-bold text-gray-900">
                <span className="inline-flex items-center gap-2"><Archive className="w-5 h-5 text-tkd-cyan" /> Archiv ({archiv.length})</span>
                <ChevronDown className="w-5 h-5 text-tkd-cyan transition-transform group-open:rotate-180" />
              </summary>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 p-5 pt-0">
                {archiv.map(d => (
                  <DownloadKarte key={d.id} d={d} />
                ))}
              </div>
            </details>
          )}
        </div>
      </section>
    </div>
  );
}
