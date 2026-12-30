import SEOHead from "@/components/SEOHead";
import { FadeIn, CTAButton, SectionHeading, MediaPlaceholder } from "@/components/SectionComponents";
import { Award, Heart, Users, Star } from "lucide-react";
import { IMAGES } from "@/lib/images";
import { trainer, absaetze, meta } from "@/lib/content";

export default function UeberUns() {
  return (
    <div className="min-h-screen">
      <SEOHead title={meta("/ueber-uns").title} description={meta("/ueber-uns").description} />
      {/* Hero */}
      <section className="relative py-32 overflow-hidden">
        <div className="absolute inset-0">
          <MediaPlaceholder label="Titelbild folgt" className="w-full h-full" />
          <div className="absolute inset-0 bg-gradient-to-r from-tkd-navy/95 via-tkd-navy/85 to-tkd-navy/60" />
        </div>
        <div className="container relative z-10">
          <FadeIn>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-heading font-extrabold text-white leading-tight">
              Über <span className="text-tkd-cyan">uns</span>
            </h1>
            <p className="mt-4 text-lg md:text-xl text-white/70 max-w-xl">
              Lernen Sie Jessica Rogg und die Philosophie hinter Jessi's Taekwondoschule kennen.
            </p>
          </FadeIn>
        </div>
      </section>

      {/* Jessica */}
      <section className="py-20 lg:py-28" style={{backgroundColor: '#F1F7F6'}}>
        <div className="container">
          <div className="grid lg:grid-cols-2 gap-12 items-center max-w-5xl mx-auto">
            <FadeIn>
              <div className="aspect-[2/3] max-w-md mx-auto rounded-lg shadow-xl overflow-hidden bg-[#0c0d13]">
                <img
                  src={IMAGES.jessicaHeroKick}
                  alt="Jessica Rogg beim Taekwondo-Kick"
                  className="w-full h-full object-contain"
                />
              </div>
            </FadeIn>
            <FadeIn delay={0.2}>
              <span className="inline-block px-4 py-1.5 bg-tkd-cyan/10 border border-tkd-cyan/30 text-tkd-cyan text-sm font-semibold rounded-full mb-4">
                Trainerin & Gründerin
              </span>
              <h2 className="text-3xl md:text-4xl font-heading font-bold text-gray-900 mb-6">
                Jessica Rogg
              </h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                Jessica Rogg trägt den <strong className="text-gray-900">4. DAN (Schwarzgurt)</strong> im Taekwondo und trainiert <strong className="text-gray-900">seit über 20 Jahren</strong>. Sie ist eine <strong className="text-gray-900">erfahrene Trainerin</strong> mit mehrfachen Deutschen und Internationalen Meisterschaften und bringt neben ihrer sportlichen Expertise auch ihre Ausbildung als Physiotherapeutin in das Training ein.
              </p>
              <p className="text-gray-700 leading-relaxed mb-6">
                Mit Jessi's Taekwondoschule hat sie einen Ort geschaffen, an dem Kinder und Jugendliche nicht nur Kampfkunst lernen, sondern auch Werte wie Respekt, Disziplin und Selbstvertrauen entwickeln. Ihr Ziel: Jeder Schüler soll mit einem Lächeln aus dem Training gehen und gestärkt in den Alltag zurückkehren.
              </p>

              <div className="grid grid-cols-2 gap-4 mb-8">
                {[
                  { icon: Award, label: "4. DAN Schwarzgurt" },
                  { icon: Star, label: "20+ Jahre Taekwondo" },
                  { icon: Heart, label: "Physiotherapeutin" },
                  { icon: Users, label: "Erfahrene Trainerin" },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <item.icon className="w-4 h-4 text-tkd-cyan shrink-0" />
                    <span className="text-gray-700 text-sm">{item.label}</span>
                  </div>
                ))}
              </div>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* Trainerteam */}
      <section className="py-20 lg:py-28" style={{backgroundColor: '#E8F2F0'}}>
        <div className="container">
          <FadeIn>
            <SectionHeading title="Unser Trainerteam" subtitle="Kompetenz. Erfahrung. Leidenschaft." />
          </FadeIn>
          <div className="max-w-4xl mx-auto mb-12">
            <FadeIn>
              <p className="text-gray-700 text-center leading-relaxed mb-8">
                Bei Jessi's Taekwondoschule steht Qualität an erster Stelle. Unser Trainerteam vereint jahrzehntelange Erfahrung, nationale und internationale Wettkampferfolge sowie pädagogische Kompetenz – vom Kindertraining bis zum Leistungssport.
              </p>
            </FadeIn>
          </div>

          {/* Trainerteam – Pages CMS: „Trainerteam“ (Bilder, Texte, Qualifikationen, ein-/ausblenden) */}
          {trainer.map(t => (
            <div key={t.name} className="max-w-4xl mx-auto mb-12 bg-white rounded-lg p-6 sm:p-8 border border-gray-200 shadow-sm">
              <FadeIn>
                <div className={t.bild ? "grid md:grid-cols-[13rem_1fr] gap-6 items-start" : ""}>
                  {t.bild && (
                    <img
                      src={t.bild}
                      alt={t.bild_alt || t.name}
                      loading="lazy"
                      className="w-full max-w-xs mx-auto md:max-w-none aspect-[3/4] object-cover rounded-md"
                      style={t.bild_ausschnitt ? { objectPosition: t.bild_ausschnitt } : undefined}
                    />
                  )}
                  <div>
                    <h3 className="text-2xl font-heading font-bold text-gray-900 mb-2">{t.name}</h3>
                    {t.untertitel && <p className="text-tkd-cyan font-semibold mb-4">{t.untertitel}</p>}
                    {absaetze(t.text).map((absatz, i) => (
                      <p key={i} className="text-gray-700 leading-relaxed mb-3 last:mb-0">{absatz}</p>
                    ))}
                    {t.qualifikationen && t.qualifikationen.filter(Boolean).length > 0 && (
                      <div className="mt-5 rounded-lg bg-[#F1F7F6] border border-tkd-cyan/15 p-4">
                        <p className="text-xs font-bold uppercase tracking-[0.14em] text-gray-500 mb-2">Qualifikationen</p>
                        <ul className="space-y-1.5">
                          {t.qualifikationen.filter(Boolean).map((q, i) => (
                            <li key={i} className="flex items-start gap-2 text-sm text-gray-800">
                              <Award className="w-4 h-4 text-tkd-cyan shrink-0 mt-0.5" />
                              <span>{q}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </FadeIn>
            </div>
          ))}

          {/* Philosophie im Trainerteam */}
          <div className="max-w-4xl mx-auto bg-white rounded-lg p-8 border border-gray-200 shadow-sm">
            <FadeIn>
              <h3 className="text-2xl font-heading font-bold text-gray-900 mb-4">Unsere Philosophie</h3>
              <p className="text-gray-700 leading-relaxed mb-4">Wir vereinen:</p>
              <ul className="text-gray-700 space-y-2 mb-4">
                <li>✓ Über 100 Jahre gebündelte Trainererfahrung</li>
                <li>✓ Nationale & internationale Wettkampferfolge</li>
                <li>✓ Pädagogische Kompetenz im Kinderbereich</li>
                <li>✓ Leistungsorientiertes Training auf hohem Niveau</li>
                <li>✓ Werte wie Respekt, Disziplin und Zielstrebigkeit</li>
              </ul>
              <p className="text-gray-900 font-semibold">Jessi's Taekwondoschule steht für Qualität – vom ersten Probetraining bis zum Schwarzgurt.</p>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* Kooperationen - dark section */}
      <section className="py-20 lg:py-28" style={{backgroundColor: '#142640'}}>
        <div className="container">
          <FadeIn>
            <SectionHeading title="Kooperationen & Verbände" subtitle="Zusammenarbeit mit etablierten Organisationen" light />
          </FadeIn>
          <div className="grid md:grid-cols-2 gap-8 max-w-3xl mx-auto">
            {[
              {
                title: "SG Krumbach",
                desc: "Jessi's Taekwondoschule ist eine Abteilung der SG Krumbach und arbeitet eng mit dem Verein zusammen.",
              },
              {
                title: "TSV Heimenkirch",
                desc: "Enge Zusammenarbeit mit dem TSV Heimenkirch. Mitglieder erhalten Rabatte auf die Mitgliedsbeiträge.",
              },
              {
                title: "BTU (Bayerische Taekwondo Union)",
                desc: "Mitglied der BTU für höchste Trainingsstandards und regionale Wettkämpfe.",
              },
              {
                title: "DTU (Deutsche Taekwondo Union)",
                desc: "Mitglied der DTU für nationale und internationale Wettkampfmöglichkeiten.",
              },
            ].map((item, i) => (
              <FadeIn key={i} delay={i * 0.1}>
                <div className="bg-white/5 rounded-lg p-6 border border-white/10">
                  <h3 className="text-lg font-heading font-bold text-tkd-cyan mb-3">{item.title}</h3>
                  <p className="text-white/85 leading-relaxed">{item.desc}</p>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Philosophie - light section */}
      <section className="py-20 lg:py-28" style={{backgroundColor: '#E8F2F0'}}>
        <div className="container">
          <FadeIn>
            <SectionHeading title="Unsere Philosophie" subtitle="Was uns antreibt und was wir vermitteln" />
          </FadeIn>
          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            {[
              { title: "Respekt", desc: "Gegenseitiger Respekt ist die Grundlage unseres Trainings. Wir behandeln jeden so, wie wir selbst behandelt werden möchten." },
              { title: "Disziplin", desc: "Disziplin bedeutet nicht Strenge, sondern die Fähigkeit, sich Ziele zu setzen und konsequent darauf hinzuarbeiten." },
              { title: "Freude", desc: "Training soll Spaß machen. Nur wer mit Freude dabei ist, lernt nachhaltig und bleibt langfristig motiviert." },
            ].map((item, i) => (
              <FadeIn key={i} delay={i * 0.15}>
                <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm text-center h-full">
                  <h3 className="text-xl font-heading font-bold text-gray-900 mb-3">{item.title}</h3>
                  <p className="text-gray-600 leading-relaxed text-sm">{item.desc}</p>
                </div>
              </FadeIn>
            ))}
          </div>
          <FadeIn delay={0.3}>
            <div className="text-center mt-12">
              <CTAButton>Jetzt Probetraining sichern</CTAButton>
            </div>
          </FadeIn>
        </div>
      </section>
    </div>
  );
}
