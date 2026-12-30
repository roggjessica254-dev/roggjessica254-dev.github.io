import SEOHead from "@/components/SEOHead";
import { TrainingszeitenBlock } from "@/components/Standorte";
import { meta, standorte } from "@/lib/content";
import { mindestalter } from "@shared/standorte.js";
import { FadeIn, CTAButton, SectionHeading } from "@/components/SectionComponents";
import { IMAGES } from "@/lib/images";
import { Zap, Heart, Users, Award, Target, Shield } from "lucide-react";

export default function Jugendliche() {
  return (
    <div className="min-h-screen">
      <SEOHead title={meta("/jugendliche").title} description={meta("/jugendliche").description} />

      {/* Hero */}
      <section className="relative min-h-[60vh] flex items-center overflow-hidden">
        <div className="absolute inset-0">
          <img src={IMAGES.jugendlicheTrainingNeu} alt="Jugendliche beim Taekwondo-Training" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-tkd-navy/95 via-tkd-navy/85 to-tkd-navy/60" />
        </div>
        <div className="container relative z-10 pt-28 pb-16">
          <FadeIn>
            <span className="inline-block px-4 py-1.5 bg-tkd-cyan/10 border border-tkd-cyan/30 text-tkd-cyan text-sm font-semibold rounded-full mb-4">
              Ab {mindestalter({ standorte }, "jugendliche")} Jahren
            </span>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-heading font-extrabold text-white leading-tight">
              Taekwondo für <span className="text-tkd-cyan">Jugendliche</span>
            </h1>
            <p className="mt-4 text-lg md:text-xl text-white/70 max-w-xl">
              Stärke, Selbstvertrauen und Teamgeist. Taekwondo begleitet Jugendliche durch eine wichtige Lebensphase.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <CTAButton>Probetraining vereinbaren</CTAButton>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* Warum Taekwondo für Jugendliche */}
      <section className="py-20 lg:py-28" style={{ backgroundColor: "#F1F7F6" }}>
        <div className="container">
          <FadeIn>
            <SectionHeading
              title="Warum Taekwondo für Jugendliche?"
              subtitle="Mehr als Sport, eine Lebensschule"
            />
          </FadeIn>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              { icon: Zap, title: "Fitness & Kraft", desc: "Ganzkörpertraining für Ausdauer, Kraft und Flexibilität, perfekt für das Jugendalter, in dem der Körper sich entwickelt." },
              { icon: Heart, title: "Selbstvertrauen", desc: "Taekwondo stärkt das Selbstbewusstsein und hilft Jugendlichen, mit Herausforderungen selbstsicher umzugehen." },
              { icon: Shield, title: "Selbstverteidigung", desc: "Praktische Selbstverteidigungstechniken vermitteln Sicherheit im Alltag, ohne Aggression zu fördern." },
              { icon: Target, title: "Disziplin & Fokus", desc: "Regelmäßiges Training schult Konzentration und Durchhaltevermögen. Wertvolle Kompetenzen für Schule und Beruf." },
              { icon: Users, title: "Gemeinschaft", desc: "Trainiere mit Gleichgesinnten in einer unterstützenden Gruppe und schließe Freundschaften, die über das Training hinausgehen." },
              { icon: Award, title: "Gürtelsystem", desc: "Klare Ziele durch das Gürtelsystem. Jede Prüfung ist ein sichtbarer Beweis für persönlichen Fortschritt." },
            ].map((item, i) => (
              <FadeIn key={i} delay={i * 0.1}>
                <div className="bg-white rounded-lg p-6 border border-gray-200 h-full shadow-sm">
                  <item.icon className="w-8 h-8 text-tkd-cyan mb-4" />
                  <h3 className="text-lg font-heading font-bold text-gray-900 mb-2">{item.title}</h3>
                  <p className="text-gray-600 text-sm leading-relaxed">{item.desc}</p>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Trainingsablauf */}
      <section className="py-20 lg:py-28" style={{ backgroundColor: "#E8F2F0" }}>
        <div className="container">
          <FadeIn>
            <SectionHeading title="So läuft das Training ab" subtitle="Aufbau einer typischen Trainingseinheit" />
          </FadeIn>
          <div className="max-w-3xl mx-auto space-y-6">
            {[
              { step: "1", title: "Aufwärmen", desc: "Wir beginnen mit Dehnübungen und leichten Cardio-Elementen, um den Körper auf das Training vorzubereiten." },
              { step: "2", title: "Techniktraining", desc: "Fokus auf Kicks, Schläge und Blöcke. Wir arbeiten an Präzision, Geschwindigkeit und korrekter Form." },
              { step: "3", title: "Partnerübungen", desc: "Praktische Anwendung in kontrollierten Szenarien mit Partnern. Sicherheit steht an erster Stelle." },
              { step: "4", title: "Kondition & Kraft", desc: "Gezieltes Training für Ausdauer und Muskelaufbau, angepasst an das individuelle Fitnesslevel." },
              { step: "5", title: "Cool-Down", desc: "Abschließendes Dehnen und Entspannung zur Regeneration und mentalen Ruhe." },
            ].map((item, i) => (
              <FadeIn key={i} delay={i * 0.1}>
                <div className="flex gap-6">
                  <div className="w-12 h-12 bg-tkd-cyan/10 border border-tkd-cyan/30 rounded-full flex items-center justify-center shrink-0">
                    <span className="text-tkd-cyan font-heading font-bold">{item.step}</span>
                  </div>
                  <div>
                    <h3 className="text-xl font-heading font-bold text-gray-900 mb-2">{item.title}</h3>
                    <p className="text-gray-600 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Trainingszeiten – automatisch aus Pages CMS („Standorte & Trainingsgruppen“) */}
      <TrainingszeitenBlock bereich="jugendliche" hintergrund="#F1F7F6" />

      {/* CTA */}
      <section className="py-20 lg:py-28" style={{ backgroundColor: "#E8F2F0" }}>
        <div className="container text-center">
          <FadeIn>
            <h2 className="text-3xl md:text-4xl font-heading font-bold text-gray-900 mb-4">
              Bereit, deine Stärke zu entdecken?
            </h2>
            <p className="text-lg text-gray-600 mb-8 max-w-xl mx-auto">
              Komm zu einem kostenlosen Probetraining und erlebe selbst, was Taekwondo für dich bedeuten kann.
            </p>
            <CTAButton>Kostenloses Probetraining sichern</CTAButton>
          </FadeIn>
        </div>
      </section>
    </div>
  );
}
