// Bausteine rund um Standorte und Trainingsgruppen.
// Alle Angaben kommen aus content/standorte.json (Pages CMS: „Standorte & Trainingsgruppen“).
// Eine Änderung dort wirkt automatisch auf allen Seiten.
import { Link } from "wouter";
import { MapPin, Clock, Navigation, CheckCircle, Info, Sparkles, ArrowRight, Car } from "lucide-react";
import SEOHead from "@/components/SEOHead";
import { FadeIn, CTAButton, SectionHeading } from "@/components/SectionComponents";
import {
  standorte,
  standortById,
  altershinweis,
  startseite,
  meta,
  absaetze,
  type StandortDaten,
} from "@/lib/content";
import { pfad, istGeplant, adresseZeile, mapsLink, zeitText, alterText, gruppenNachBereich } from "@shared/standorte.js";

// Akzentfarben je Standort (bisheriges Design: Heimenkirch Türkis, Kißlegg Koralle)
const AKZENT: Record<string, { text: string; bg: string; border: string; badge: string }> = {
  cyan: { text: "text-tkd-cyan", bg: "bg-tkd-cyan/10", border: "border-tkd-cyan/30", badge: "bg-tkd-cyan/10 border-tkd-cyan/30 text-tkd-cyan" },
  coral: { text: "text-[#FF6B6B]", bg: "bg-[#FF6B6B]/10", border: "border-[#FF6B6B]/30", badge: "bg-[#FF6B6B]/20 border-[#FF6B6B]/30 text-[#FF6B6B]" },
};
export function akzent(standortId: string) {
  return standortId === "kisslegg" ? AKZENT.coral : AKZENT.cyan;
}

export function probetrainingLink(s: StandortDaten) {
  return `/probetraining?standort=${s.id}`;
}

/** Kleine Kennzeichnung für geplante Standorte */
export function GeplantBadge({ s, hell = false }: { s: StandortDaten; hell?: boolean }) {
  if (!istGeplant(s)) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        hell ? "bg-tkd-cyan/15 border-tkd-cyan/40 text-tkd-cyan" : "bg-tkd-cyan/10 border-tkd-cyan/30 text-[#0b7f8a]"
      }`}
    >
      <Sparkles className="w-3 h-3" />
      Eröffnung {s.eroeffnung_text || "geplant"}
    </span>
  );
}

/** Hinweis zu Altersangaben (Text in Pages CMS) */
export function AltersHinweis({ hell = false }: { hell?: boolean }) {
  if (!altershinweis) return null;
  return (
    <p className={`flex items-start gap-2 text-sm leading-relaxed ${hell ? "text-white/70" : "text-gray-600"}`}>
      <Info className="w-4 h-4 text-tkd-cyan shrink-0 mt-0.5" />
      <span>{altershinweis}</span>
    </p>
  );
}

/** Trainingszeiten aller Standorte für einen Bereich (kinder / jugendliche / erwachsene) */
export function TrainingszeitenBlock({
  bereich,
  untertitel,
  hintergrund = "#E8F2F0",
}: {
  bereich: "kinder" | "jugendliche" | "erwachsene";
  untertitel?: string;
  hintergrund?: string;
}) {
  const liste = gruppenNachBereich({ standorte }, bereich) as { standort: StandortDaten; gruppen: StandortDaten["gruppen"] }[];
  const anzahl = liste.length;
  const zahlwort = ["keinem", "einem", "zwei", "drei", "vier", "fünf"][anzahl] ?? String(anzahl);
  const sub = untertitel ?? (anzahl === 1 ? `Training in ${liste[0]?.standort.name}` : `Wöchentliches Training an ${zahlwort} Standorten`);
  const spalten = anzahl >= 3 ? "lg:grid-cols-3 md:grid-cols-2" : anzahl === 2 ? "md:grid-cols-2" : "max-w-md";
  return (
    <section className="py-20 lg:py-28" style={{ backgroundColor: hintergrund }}>
      <div className="container">
        <FadeIn>
          <SectionHeading title="Trainingszeiten" subtitle={sub} />
        </FadeIn>
        <div className={`grid gap-6 lg:gap-8 mx-auto ${spalten} ${anzahl >= 3 ? "max-w-6xl" : "max-w-4xl"}`}>
          {liste.map(({ standort: s, gruppen }, i) => {
            const a = akzent(s.id);
            return (
              <FadeIn key={s.id} delay={0.1 * (i + 1)}>
                <div className="bg-white rounded-xl p-6 sm:p-8 border border-gray-200 shadow-sm h-full flex flex-col">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <h3 className={`text-2xl font-heading font-bold ${a.text}`}>{s.name}</h3>
                    <GeplantBadge s={s} />
                  </div>
                  <p className="text-gray-500 text-sm mb-5">{s.trainingsort}</p>
                  <div className="space-y-4 flex-1">
                    {gruppen.map((g, k) => (
                      <div key={g.id} className={k < gruppen.length - 1 ? "border-b border-gray-100 pb-4" : ""}>
                        <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">{g.name}</p>
                        <p className="text-xl font-heading font-bold text-gray-900">{s.trainingstag}</p>
                        <p className={`${a.text} font-semibold`}>{zeitText(g)}</p>
                        {g.voll && !istGeplant(s) && (
                          <p className="text-xs text-orange-700 font-semibold mt-1">Kurs aktuell voll. Warteliste möglich.</p>
                        )}
                      </div>
                    ))}
                  </div>
                  <Link href={pfad(s)} className={`mt-5 inline-flex items-center gap-1.5 text-sm font-semibold ${a.text} hover:gap-2.5 transition-all`}>
                    Standort {s.name} <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </FadeIn>
            );
          })}
        </div>
        <div className="max-w-3xl mx-auto mt-8">
          <AltersHinweis />
        </div>
        <FadeIn delay={0.3}>
          <div className="text-center mt-10">
            <CTAButton>Probetraining vereinbaren</CTAButton>
          </div>
        </FadeIn>
      </div>
    </section>
  );
}

/** Hinweis auf die Eröffnung in Leutkirch (Startseite, in Pages CMS ein-/ausblendbar) */
export function EroeffnungsHinweis() {
  const h = startseite.leutkirch_hinweis;
  if (!h || !h.aktiv || !h.titel) return null;
  return (
    <section className="bg-tkd-navy pb-2">
      <div className="container">
        <FadeIn>
          <Link
            href={h.link || "/taekwondo-leutkirch"}
            className="group relative block overflow-hidden rounded-xl border border-tkd-cyan/30 bg-gradient-to-r from-tkd-cyan/15 via-tkd-cyan/5 to-transparent p-5 sm:p-6 hover:border-tkd-cyan/60 transition-colors"
          >
            <div className="flex flex-col md:flex-row md:items-center gap-4 md:gap-6">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-tkd-cyan/20 text-tkd-cyan">
                <Sparkles className="h-6 w-6" />
              </span>
              <div className="flex-1">
                {h.kennzeichnung && (
                  <span className="inline-block mb-1 text-xs font-bold uppercase tracking-[0.14em] text-tkd-cyan">{h.kennzeichnung}</span>
                )}
                <p className="text-lg sm:text-xl font-heading font-bold text-white">{h.titel}</p>
                {h.text && <p className="mt-1 text-sm sm:text-base text-white/75 leading-relaxed">{h.text}</p>}
              </div>
              {h.button_text && (
                <span className="inline-flex items-center justify-center gap-2 self-start md:self-center rounded-md bg-tkd-cyan px-4 py-2.5 text-sm font-heading font-bold text-tkd-navy group-hover:opacity-90">
                  {h.button_text} <ArrowRight className="h-4 w-4" />
                </span>
              )}
            </div>
          </Link>
        </FadeIn>
      </div>
    </section>
  );
}

/** Drei Standort-Kacheln für den oberen Bereich der Startseite */
export function StandortLeiste() {
  return (
    <div className="mt-8">
      <p className="text-sm font-semibold text-white/60 mb-3">Unsere Standorte</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {standorte.map(s => (
          <Link
            key={s.id}
            href={pfad(s)}
            className="group flex items-start gap-3 rounded-lg border border-white/10 bg-white/5 px-4 py-3 hover:border-tkd-cyan/50 hover:bg-white/10 transition-colors"
          >
            <MapPin className="w-5 h-5 text-tkd-cyan shrink-0 mt-0.5" />
            <span className="min-w-0">
              <span className="block font-heading font-bold text-white group-hover:text-tkd-cyan transition-colors">{s.name}</span>
              <span className="block text-xs text-white/60">
                {istGeplant(s) ? `Neu · ab ${s.eroeffnung_text}` : `${s.trainingstag}s`}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

/** Vollständige Standortseite (Heimenkirch, Kißlegg, Leutkirch) */
export function StandortSeite({ id }: { id: string }) {
  const s = standortById(id);
  if (!s) return null;
  const a = akzent(s.id);
  const geplant = istGeplant(s);
  const m = meta(pfad(s));
  const andere = standorte.filter(x => x.id !== s.id);
  const text = absaetze(s.beschreibung);
  return (
    <div className="min-h-screen">
      <SEOHead title={m.title} description={m.description} />
      {/* Hero */}
      <section className="relative py-32 overflow-hidden bg-tkd-navy">
        <div className="container relative z-10">
          <FadeIn>
            <span className={`inline-block px-4 py-1.5 border text-sm font-semibold rounded-full mb-4 ${a.badge}`}>
              {geplant ? `Neuer Standort · Eröffnung geplant: ${s.eroeffnung_text}` : "Standort"}
            </span>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-heading font-extrabold text-white leading-tight">
              Taekwondo in <span className={a.text}>{s.ort}</span>
            </h1>
            <p className="mt-4 text-lg md:text-xl text-white/70 max-w-2xl">{s.kurzbeschreibung}</p>
          </FadeIn>
        </div>
      </section>

      {/* Info + Route */}
      <section className="py-20 lg:py-28" style={{ backgroundColor: "#E8F2F0" }}>
        <div className="container">
          <div className="grid lg:grid-cols-2 gap-12 max-w-5xl mx-auto">
            <FadeIn>
              <div className="space-y-8">
                {text.length > 0 && (
                  <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
                    <h2 className="text-lg font-heading font-bold text-gray-900 mb-3">Taekwondo in {s.ort}</h2>
                    <div className="space-y-3">
                      {text.map((t, i) => (
                        <p key={i} className="text-gray-700 leading-relaxed text-sm sm:text-base">{t}</p>
                      ))}
                    </div>
                  </div>
                )}

                {/* Adresse */}
                <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
                  <div className="flex items-start gap-3">
                    <MapPin className={`w-6 h-6 shrink-0 mt-0.5 ${a.text}`} />
                    <div>
                      <h2 className="text-lg font-heading font-bold text-gray-900">{s.trainingsort}</h2>
                      <p className="text-gray-500">{adresseZeile(s)}</p>
                    </div>
                  </div>
                </div>

                {/* Trainingszeiten */}
                <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
                  <div className="flex items-center gap-3 mb-4">
                    <Clock className={`w-6 h-6 ${a.text}`} />
                    <h2 className="text-lg font-heading font-bold text-gray-900">Trainingszeiten ({s.trainingstag})</h2>
                  </div>
                  <div className="space-y-3">
                    {s.gruppen.map(g => (
                      <div key={g.id} className="flex flex-col items-start gap-1 py-2 border-b border-gray-100 last:border-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                        <span className="text-gray-700 text-sm">
                          {g.name}
                          {g.voll && !geplant && <span className="block text-xs text-orange-700 font-semibold">Kurs aktuell voll · Warteliste möglich</span>}
                        </span>
                        <span className={`${a.text} font-semibold text-sm whitespace-nowrap`}>{zeitText(g)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4">
                    <AltersHinweis />
                  </div>
                </div>

                {s.vor_ort && s.vor_ort.length > 0 && (
                  <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
                    <h2 className="text-lg font-heading font-bold text-gray-900 mb-4">Vor Ort</h2>
                    <div className="space-y-3">
                      {s.vor_ort.map((v, i) => (
                        <div key={i} className="flex items-center gap-3">
                          {/park/i.test(v) ? <Car className={`w-5 h-5 shrink-0 ${a.text}`} /> : <CheckCircle className={`w-5 h-5 shrink-0 ${a.text}`} />}
                          <span className="text-gray-700 text-sm">{v}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row flex-wrap gap-3">
                  <CTAButton href={probetrainingLink(s)}>
                    {geplant ? `Unverbindlich für ${s.name} vormerken` : `Probetraining in ${s.name}`}
                  </CTAButton>
                  <CTAButton href="/kontakt" variant="outline">Kontakt</CTAButton>
                </div>
              </div>
            </FadeIn>

            {/* Routenplanung (Google Maps erst nach Klick) */}
            <FadeIn delay={0.2}>
              <a
                href={mapsLink(s)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Route zum Training in ${s.ort} in Google Maps öffnen`}
                className="group flex min-h-[320px] h-full flex-col justify-between rounded-lg border border-tkd-cyan/20 bg-tkd-navy p-6 text-white shadow-sm transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-tkd-cyan/40 sm:min-h-[400px] sm:p-10"
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-tkd-cyan/15 text-tkd-cyan">
                  <MapPin className="h-7 w-7" />
                </span>
                <span className="block">
                  <span className="mb-2 block font-heading text-2xl font-bold">Route planen</span>
                  <span className="mb-6 block max-w-sm text-sm leading-relaxed text-white/75">
                    {s.trainingsort}, {adresseZeile(s)}. Google Maps wird erst nach deinem Klick geöffnet.
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-md bg-white px-4 py-3 text-sm font-semibold text-tkd-navy transition-colors group-hover:bg-tkd-cyan">
                    <Navigation className="h-4 w-4" />
                    Route in Google Maps öffnen
                  </span>
                </span>
              </a>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* Weitere Standorte (interne Verlinkung) */}
      <section className="py-16 bg-[#F1F7F6]">
        <div className="container max-w-5xl">
          <h2 className="text-2xl font-heading font-bold text-gray-900 mb-6 text-center">Weitere Standorte</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {andere.map(x => (
              <Link key={x.id} href={pfad(x)} className="group flex items-center justify-between gap-4 bg-white rounded-lg border border-gray-200 p-5 shadow-sm hover:border-tkd-cyan/50 transition-colors">
                <span>
                  <span className="block font-heading font-bold text-gray-900 group-hover:text-tkd-cyan">Taekwondo in {x.name}</span>
                  <span className="block text-sm text-gray-500">
                    {x.trainingsort} · {istGeplant(x) ? `Eröffnung ${x.eroeffnung_text}` : `${x.trainingstag}s`}
                  </span>
                </span>
                <ArrowRight className="w-5 h-5 text-tkd-cyan shrink-0" />
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
