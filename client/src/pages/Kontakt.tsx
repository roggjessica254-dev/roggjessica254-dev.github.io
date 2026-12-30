import SEOHead from "@/components/SEOHead";
import { Link } from "wouter";
import { standorte, meta } from "@/lib/content";
import { akzent } from "@/components/Standorte";
import { pfad, istGeplant, adresseZeile } from "@shared/standorte.js";
import { FadeIn, CTAButton } from "@/components/SectionComponents";
import { Phone, Mail, MapPin, Clock } from "lucide-react";

export default function Kontakt() {
  return (
    <div className="min-h-screen">
      <SEOHead title={meta("/kontakt").title} description={meta("/kontakt").description} />
      <section className="relative py-32 overflow-hidden bg-tkd-navy">
        <div className="container relative z-10 text-center">
          <FadeIn>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-heading font-extrabold text-white">
              <span className="text-tkd-cyan">Kontakt</span>
            </h1>
            <p className="mt-4 text-lg text-white/70 max-w-2xl mx-auto">
              Wir freuen uns auf Ihre Nachricht. Erreichen Sie uns per Telefon oder E-Mail.
            </p>
          </FadeIn>
        </div>
      </section>

      <section className="py-20 lg:py-28" style={{backgroundColor: '#E8F2F0'}}>
        <div className="container max-w-4xl mx-auto">
          <div className="grid md:grid-cols-2 gap-8">
            <FadeIn>
              <div className="space-y-6">
                <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
                  <h3 className="text-lg font-heading font-bold text-gray-900 mb-4">Kontaktdaten</h3>
                  <div className="space-y-4">
                    <a href="tel:+491629277072" className="flex items-center gap-3 text-gray-700 hover:text-tkd-cyan transition-colors">
                      <Phone className="w-5 h-5 text-tkd-cyan shrink-0" />
                      <span>0162 9277072</span>
                    </a>
                    <a href="mailto:info@jessistaekwondoschule.de" className="flex items-center gap-3 text-gray-700 hover:text-tkd-cyan transition-colors">
                      <Mail className="w-5 h-5 text-tkd-cyan shrink-0" />
                      <span>info@jessistaekwondoschule.de</span>
                    </a>
                  </div>
                </div>

                <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
                  <h3 className="text-lg font-heading font-bold text-gray-900 mb-4">Standorte</h3>
                  <div className="space-y-4">
                    {standorte.map(st => {
                      const a = akzent(st.id);
                      return (
                        <Link key={st.id} href={pfad(st)} className="flex items-start gap-3 group">
                          <MapPin className={`w-5 h-5 shrink-0 mt-0.5 ${a.text}`} />
                          <div>
                            <p className="text-gray-900 font-medium group-hover:text-tkd-cyan transition-colors">
                              {st.name} {istGeplant(st) && <span className="ml-1 text-xs font-semibold text-tkd-cyan">neu · Eröffnung {st.eroeffnung_text}</span>}
                            </p>
                            <p className="text-gray-600 text-sm">{st.trainingsort}, {adresseZeile(st)}</p>
                            <p className={`text-sm mt-1 ${a.text}`}>{st.trainingstag}s</p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            </FadeIn>

            <FadeIn delay={0.2}>
              <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
                <h3 className="text-lg font-heading font-bold text-gray-900 mb-4">Schnellkontakt</h3>
                <div className="space-y-4">

                  <a
                    href="tel:+491629277072"
                    className="flex items-center justify-center gap-2 w-full py-3 bg-tkd-cyan/10 border border-tkd-cyan/30 text-tkd-cyan font-semibold rounded-md hover:bg-tkd-cyan/20 transition-colors"
                  >
                    <Phone className="w-5 h-5" />
                    Direkt anrufen
                  </a>
                  <a
                    href="mailto:info@jessistaekwondoschule.de"
                    className="flex items-center justify-center gap-2 w-full py-3 bg-gray-100 border border-gray-200 text-gray-700 font-semibold rounded-md hover:bg-gray-200 transition-colors"
                  >
                    <Mail className="w-5 h-5" />
                    E-Mail senden
                  </a>
                </div>

                <div className="mt-6 pt-6 border-t border-gray-200">
                  <p className="text-gray-500 text-sm text-center">
                    Oder direkt zum Probetraining anmelden:
                  </p>
                  <div className="mt-3 text-center">
                    <CTAButton>Probetraining sichern</CTAButton>
                  </div>
                </div>
              </div>
            </FadeIn>
          </div>
        </div>
      </section>
    </div>
  );
}
