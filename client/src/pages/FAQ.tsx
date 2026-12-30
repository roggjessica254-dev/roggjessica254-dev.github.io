import { useState } from "react";
import SEOHead from "@/components/SEOHead";
import { FadeIn, CTAButton, SectionHeading } from "@/components/SectionComponents";
import { ChevronDown } from "lucide-react";
import { standorte, beitraege, euro, meta } from "@/lib/content";
import { aufzaehlung, mindestalter, alterText, istGeplant } from "@shared/standorte.js";

// Antworten mit Standorten, Altersgruppen und Beiträgen werden automatisch aus Pages CMS erzeugt.
const daten = { standorte };
const anzahlWort = ["keinem", "einem", "zwei", "drei", "vier", "fünf"][standorte.length] ?? String(standorte.length);
const gruppenText = standorte
  .map(s => `${s.name}: ${s.gruppen.map(g => alterText(g)).join(", ")}`)
  .join("; ");
const kinderAb = mindestalter(daten, "kinder");
const kinderAbAktiv = mindestalter(daten, "kinder", true);
const standortText = aufzaehlung(
  standorte.map(s => `in ${s.name} (${s.trainingsort}, ${s.strasse}) jeden ${s.trainingstag}${istGeplant(s) ? `, Eröffnung geplant ${s.eroeffnung_text}` : ""}`)
);
const beitragText =
  beitraege.stufen
    .map(st => `${st.name} (${st.ausbildungsstand}): regulär ${euro(st.regulaer)}, TSV Heimenkirch ${euro(st.tsv)}, drittes Familienmitglied ${euro(st.drittes)} monatlich`)
    .join(". ") +
  (beitraege.flex_abo.aktiv ? `. Mit dem ${beitraege.flex_abo.titel} kannst du für ${euro(beitraege.flex_abo.preis)} ${beitraege.flex_abo.preis_zusatz} zusätzlich einmal pro Woche an einem weiteren Standort trainieren` : "") +
  ". Das Probetraining ist in jedem Fall kostenlos und unverbindlich.";

const faqs = [
  {
    q: "Für wen ist Taekwondo geeignet?",
    a: `Taekwondo ist für alle Altersgruppen geeignet, unabhängig von Geschlecht oder Fitnesslevel. Unsere Trainingsgruppen: ${gruppenText}. Die Altersangaben dienen als Orientierung. Keinerlei Vorkenntnisse sind nötig.`,
  },
  {
    q: "Wann kann mein Kind anfangen?",
    a: kinderAb !== kinderAbAktiv
      ? `In Heimenkirch und Kißlegg kann Ihr Kind ab ${kinderAbAktiv} Jahren einsteigen, in Leutkirch ab ${kinderAb} Jahren. Es gibt keine Altersgrenze nach oben. Den Einstieg vereinbaren Sie über ein Probetraining.`
      : `Ab ${kinderAb} Jahren kann Ihr Kind einsteigen. Es gibt keine Altersgrenze nach oben. Den Einstieg vereinbaren Sie über ein Probetraining.`,
  },
  {
    q: "Was muss mein Kind zum Probetraining mitbringen?",
    a: "Bequeme Sportbekleidung und etwas zu trinken. Mehr braucht es nicht. Einen Taekwondo-Anzug (Dobok) benötigen Sie erst, wenn Ihr Kind sich für eine Mitgliedschaft entscheidet. Der erste Dobok ist beim Vertragsabschluss inklusive.",
  },
  {
    q: "Braucht mein Kind Vorkenntnisse?",
    a: "Nein, keinerlei Vorkenntnisse sind nötig. Jedes Kind wird dort abgeholt, wo es steht. Unsere Trainerin Jessica geht individuell auf jedes Kind ein.",
  },
  {
    q: "Wie läuft das Probetraining ab?",
    a: "Das Probetraining ist nur nach vorheriger Buchung über unser Online-Formular möglich. Nach der Buchung erhalten Sie eine Bestätigungs-E-Mail mit allen wichtigen Informationen. Gebucht werden immer zwei Probetrainings im Abstand von einer Woche. Kommen Sie einfach zur vereinbarten Zeit zum Training. Ihr Kind trainiert jeweils eine komplette Einheit gemeinsam mit der Gruppe. Sie dürfen selbstverständlich zuschauen. Nach dem Training nehmen wir uns gerne Zeit für Ihre Fragen. Das Probetraining ist komplett kostenlos und unverbindlich.",
  },
  {
    q: "An welchen Standorten wird trainiert?",
    a: `Wir trainieren an ${anzahlWort} Standorten: ${standortText}.`,
  },
  {
    q: "Ist Taekwondo gefährlich für Kinder?",
    a: "Nein. Sicherheit hat bei uns höchste Priorität. Das Training ist altersgerecht aufgebaut und wird von einer erfahrenen Trainerin geleitet. Bei den jüngeren Kindern steht spielerisches Lernen im Vordergrund, nicht Kampf.",
  },
  {
    q: "Was kostet die Mitgliedschaft?",
    a: `Der monatliche Beitrag richtet sich nach dem Ausbildungsstand. ${beitragText}`,
  },
];

function FAQItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`rounded-lg overflow-hidden shadow-sm transition-colors duration-300 ${open ? "bg-[#142640] border border-[#1e3a5f]" : "bg-white border border-gray-200"}`}>
      <button
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center justify-between p-5 text-left transition-colors ${open ? "bg-[#142640] hover:bg-[#1a3050]" : "bg-white hover:bg-gray-50"}`}
      >
        <span className={`font-heading font-semibold pr-4 transition-colors ${open ? "text-white" : "text-gray-900"}`}>{q}</span>
        <ChevronDown className={`w-5 h-5 text-tkd-cyan shrink-0 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>
      <div className={`overflow-hidden transition-all duration-300 ${open ? "max-h-[80rem]" : "max-h-0"}`}>
        <p className={`p-5 pt-0 leading-relaxed border-t transition-colors ${open ? "text-white/85 border-white/10" : "text-gray-700 border-gray-100"}`}>{a}</p>
      </div>
    </div>
  );
}

export default function FAQ() {
  return (
    <div className="min-h-screen">
      <SEOHead title={meta("/faq").title} description={meta("/faq").description} />
      <section className="relative py-32 overflow-hidden bg-tkd-navy">
        <div className="container relative z-10 text-center">
          <FadeIn>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-heading font-extrabold text-white">
              Häufige <span className="text-tkd-cyan">Fragen</span>
            </h1>
            <p className="mt-4 text-lg text-white/70 max-w-2xl mx-auto">
              Hier finden Sie Antworten auf die häufigsten Fragen rund um Taekwondo und unser Training.
            </p>
          </FadeIn>
        </div>
      </section>

      <section className="py-20 lg:py-28" style={{backgroundColor: '#F1F7F6'}}>
        <div className="container max-w-3xl mx-auto">
          <div className="space-y-3">
            {faqs.map((faq, i) => (
              <FadeIn key={i} delay={i * 0.05}>
                <FAQItem q={faq.q} a={faq.a} />
              </FadeIn>
            ))}
          </div>

          <FadeIn delay={0.3}>
            <div className="text-center mt-12">
              <p className="text-gray-700 font-medium mb-4">Noch Fragen? Kontaktieren Sie uns direkt.</p>
              <div className="flex flex-wrap justify-center gap-4">
                <CTAButton>Probetraining sichern</CTAButton>
                <CTAButton href="/kontakt" variant="outline">Kontakt aufnehmen</CTAButton>
              </div>
            </div>
          </FadeIn>
        </div>
      </section>
    </div>
  );
}
