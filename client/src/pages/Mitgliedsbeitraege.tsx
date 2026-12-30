import SEOHead from "@/components/SEOHead";
import { FadeIn, SectionHeading } from "@/components/SectionComponents";
import { CheckCircle, Repeat } from "lucide-react";
import { beitraege, euro, absaetze, meta, flexText } from "@/lib/content";

export default function Mitgliedsbeitraege() {
  return (
    <div className="min-h-screen">
      <SEOHead title={meta("/mitgliedsbeitraege").title} description={meta("/mitgliedsbeitraege").description} />

      {/* Hero */}
      <section className="relative py-32 overflow-hidden">
        <div className="absolute inset-0 bg-tkd-navy" />
        <div className="container relative z-10">
          <FadeIn>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-heading font-extrabold text-white leading-tight">
              Mitgliedsbeiträge & <span className="text-tkd-cyan">Gebühren</span>
            </h1>
            <p className="mt-4 text-lg md:text-xl text-white/70 max-w-2xl">
              Transparente Beiträge für alle Altersgruppen – abhängig vom Ausbildungsstand.
            </p>
          </FadeIn>
        </div>
      </section>

      {/* Beitragstabelle – Pages CMS: „Mitgliedsbeiträge“ */}
      <section className="py-20 lg:py-28" style={{backgroundColor: '#142640'}}>
        <div className="container">
          <FadeIn>
            <SectionHeading title="Monatliche Mitgliedsbeiträge" subtitle="Nach Ausbildungsstand" light />
          </FadeIn>

          {/* Desktop/Tablet: gemeinsame Tabelle */}
          <div className="hidden md:block max-w-4xl mx-auto overflow-hidden rounded-xl border border-white/10">
            <table className="w-full text-white/85 text-base">
              <thead className="bg-white/5">
                <tr>
                  <th scope="col" className="text-left py-4 px-5 font-heading font-bold text-white">Ausbildungsstand</th>
                  <th scope="col" className="text-center py-4 px-4 font-heading font-bold text-white">Regulär</th>
                  <th scope="col" className="text-center py-4 px-4 font-heading font-bold text-white">TSV Heimenkirch</th>
                  <th scope="col" className="text-center py-4 px-4 font-heading font-bold text-white">Drittes Familienmitglied</th>
                </tr>
              </thead>
              <tbody>
                {beitraege.stufen.map(st => (
                  <tr key={st.name} className="border-t border-white/10">
                    <th scope="row" className="text-left py-5 px-5 font-normal">
                      <span className="block font-heading font-bold text-tkd-cyan text-lg">{st.name}</span>
                      <span className="block text-sm text-white/70">{st.ausbildungsstand}</span>
                    </th>
                    <td className="text-center py-5 px-4"><span className="text-xl font-heading font-bold text-white">{euro(st.regulaer)}</span></td>
                    <td className="text-center py-5 px-4"><span className="text-xl font-heading font-bold text-white">{euro(st.tsv)}</span></td>
                    <td className="text-center py-5 px-4"><span className="text-xl font-heading font-bold text-white">{euro(st.drittes)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="px-5 py-3 text-sm text-white/60 border-t border-white/10">Alle Beiträge monatlich.{beitraege.hinweis_tabelle ? ` ${beitraege.hinweis_tabelle}` : ""}</p>
          </div>

          {/* Smartphone: je Ausbildungsstand eine Karte, ohne seitliches Scrollen */}
          <div className="md:hidden space-y-4 max-w-md mx-auto">
            {beitraege.stufen.map(st => (
              <div key={st.name} className="rounded-xl border border-white/10 bg-white/5 p-5">
                <p className="font-heading font-bold text-tkd-cyan text-xl">{st.name}</p>
                <p className="text-sm text-white/70 mb-4">{st.ausbildungsstand}</p>
                <dl className="divide-y divide-white/10">
                  {([["Regulär", st.regulaer], ["TSV Heimenkirch", st.tsv], ["Drittes Familienmitglied", st.drittes]] as [string, number][]).map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between py-2.5">
                      <dt className="text-white/80 text-sm">{k}</dt>
                      <dd className="text-white font-heading font-bold text-lg">{euro(v)} <span className="text-xs font-normal text-white/60">/ Monat</span></dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
            {beitraege.hinweis_tabelle && <p className="text-sm text-white/60">{beitraege.hinweis_tabelle}</p>}
          </div>

          {/* Flex-Abo – Preis zentral in Pages CMS, {preis} im Text wird automatisch ersetzt */}
          {beitraege.flex_abo.aktiv && (
            <FadeIn delay={0.1}>
              <div className="mt-12 max-w-4xl mx-auto rounded-xl border-2 border-tkd-cyan/60 bg-gradient-to-br from-tkd-cyan/15 to-tkd-cyan/5 p-6 sm:p-8">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-5">
                  <div className="flex-1">
                    {beitraege.flex_abo.kennzeichnung && (
                      <span className="inline-block mb-2 px-3 py-1 rounded-full bg-tkd-cyan/20 text-tkd-cyan text-xs font-bold uppercase tracking-[0.12em]">{beitraege.flex_abo.kennzeichnung}</span>
                    )}
                    <h3 className="text-2xl font-heading font-extrabold text-white flex items-center gap-2">
                      <Repeat className="w-6 h-6 text-tkd-cyan" />
                      {beitraege.flex_abo.titel}
                    </h3>
                    {beitraege.flex_abo.frage && <p className="mt-2 text-lg font-heading font-semibold text-white">{beitraege.flex_abo.frage}</p>}
                    <div className="mt-3 space-y-2">
                      {absaetze(flexText(beitraege.flex_abo.beschreibung)).map((t, i) => (
                        <p key={i} className="text-white/80 leading-relaxed">{t}</p>
                      ))}
                    </div>
                  </div>
                  <div className="sm:text-right shrink-0 rounded-lg bg-tkd-navy/40 px-5 py-4 border border-tkd-cyan/20">
                    <p className="text-4xl font-heading font-black text-tkd-cyan">+{euro(beitraege.flex_abo.preis)}</p>
                    <p className="text-sm text-white/70 max-w-[12rem] sm:ml-auto">{beitraege.flex_abo.preis_zusatz}</p>
                  </div>
                </div>
              </div>
            </FadeIn>
          )}
        </div>
      </section>

      {/* Anmeldegebühr – Pages CMS: „Mitgliedsbeiträge“ */}
      <section className="py-20 lg:py-28" style={{backgroundColor: '#F1F7F6'}}>
        <div className="container">
          <FadeIn>
            <SectionHeading title="Anmeldegebühr" subtitle="Einmalig bei Vertragsabschluss" />
          </FadeIn>
          <div className="max-w-3xl mx-auto grid sm:grid-cols-2 gap-6">
            <div className="bg-white rounded-lg p-6 sm:p-8 border border-gray-200 shadow-sm">
              <h3 className="text-xl font-heading font-bold text-tkd-cyan mb-3">{beitraege.anmeldegebuehr.erstes.titel}</h3>
              <p className="text-4xl font-heading font-bold text-gray-900 mb-1">{euro(beitraege.anmeldegebuehr.erstes.betrag)}</p>
              <p className="text-sm text-gray-500 mb-4">einmalig</p>
              {beitraege.anmeldegebuehr.erstes.enthalten.length > 0 && (
                <>
                  <p className="text-sm font-semibold text-gray-900 mb-2">Enthalten sind:</p>
                  <ul className="space-y-1.5">
                    {beitraege.anmeldegebuehr.erstes.enthalten.map((e, i) => (
                      <li key={i} className="flex items-center gap-2 text-gray-700 text-sm">
                        <CheckCircle className="w-4 h-4 text-tkd-cyan shrink-0" /> {e}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
            <div className="bg-white rounded-lg p-6 sm:p-8 border border-gray-200 shadow-sm">
              <h3 className="text-xl font-heading font-bold text-tkd-cyan mb-3">{beitraege.anmeldegebuehr.weitere.titel}</h3>
              <p className="text-4xl font-heading font-bold text-gray-900 mb-1">{euro(beitraege.anmeldegebuehr.weitere.betrag)}</p>
              <p className="text-sm text-gray-500">einmalig</p>
              {beitraege.anmeldegebuehr.weitere.text && <p className="text-gray-700 text-sm mt-4">{beitraege.anmeldegebuehr.weitere.text}</p>}
            </div>
          </div>
        </div>
      </section>

      {/* Kooperationen & Rabatte */}
      <section className="py-20 lg:py-28" style={{backgroundColor: '#E8F2F0'}}>
        <div className="container">
          <FadeIn>
            <SectionHeading title="Kooperationen & Rabatte" subtitle="Spezielle Konditionen für Partner" />
          </FadeIn>
          <div className="grid md:grid-cols-2 gap-6 max-w-3xl mx-auto">
            {[
              {
                title: "TSV Heimenkirch",
                desc: "Mitglieder des TSV Heimenkirch erhalten einen vergünstigten Monatsbeitrag.",
              },
              {
                title: "SG Krumbach",
                desc: "Jessi's Taekwondoschule ist eine Abteilung der SG Krumbach mit enger Zusammenarbeit.",
              },
              {
                title: "BTU",
                desc: "Mitglied der Bayerischen Taekwondo Union für höchste Trainingsstandards.",
              },
              {
                title: "DTU",
                desc: "Mitglied der Deutschen Taekwondo Union für nationale und internationale Wettkämpfe.",
              },
            ].map((item, i) => (
              <FadeIn key={i} delay={i * 0.1}>
                <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
                  <div className="flex items-start gap-3">
                    <CheckCircle className="w-5 h-5 text-tkd-cyan shrink-0 mt-1" />
                    <div>
                      <h3 className="text-lg font-heading font-bold text-gray-900 mb-2">{item.title}</h3>
                      <p className="text-gray-600 text-sm">{item.desc}</p>
                    </div>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Fragen */}
      <section className="py-20 lg:py-28" style={{backgroundColor: '#F1F7F6'}}>
        <div className="container text-center">
          <FadeIn>
            <h2 className="text-3xl md:text-4xl font-heading font-bold text-gray-900 mb-4">Noch Fragen?</h2>
            <p className="text-lg text-gray-600 mb-8 max-w-xl mx-auto">
              Kontaktieren Sie uns gerne für weitere Informationen zu den Beitragssätzen oder individuellen Fragen.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <a
                href="tel:+491629277072"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-tkd-cyan text-tkd-navy font-heading font-bold rounded-md hover:bg-tkd-cyan/90 transition-colors"
              >
                Anrufen: 0162 9277072
              </a>

            </div>
          </FadeIn>
        </div>
      </section>
    </div>
  );
}
