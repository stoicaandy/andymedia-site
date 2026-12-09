import type { Metadata } from "next";
import Link from "next/link";
import ServicesZoomClient from "@/app/components/ServicesZoomClient";
import ZoomSingleCard from "@/app/components/ZoomSingleCard";

import { SITE } from "@/app/data/site";

const SEO_TITLE = "Servicii sonorizare, lumini și ecrane LED Iași";

const SEO_DESCRIPTION =
  "Sonorizare profesională d&b audiotechnik, sunetist, mixaj live, lumini DMX, ecrane LED, scenă și producție tehnică pentru evenimente în Iași și România.";

const canonicalUrl = `${SITE.url}/servicii`;
const ogImage = `${SITE.url}/og/schela-lumini-iasi.jpg`;

export const metadata: Metadata = {
  title: SEO_TITLE,
  description: SEO_DESCRIPTION,
  alternates: { canonical: canonicalUrl },
  openGraph: {
    title: `${SEO_TITLE} | ${SITE.brand}`,
    description: SEO_DESCRIPTION,
    url: canonicalUrl,
    siteName: SITE.brand,
    locale: "ro_RO",
    type: "website",
    images: [
      {
        url: ogImage,
        width: 1200,
        height: 630,
        alt: "ANDYmedia – producție tehnică și lumini de scenă în Iași",
        type: "image/jpeg",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SEO_TITLE} | ${SITE.brand}`,
    description: SEO_DESCRIPTION,
    images: [ogImage],
  },
};

type ServiceBlock = {
  id: string;
  title: string;
  subtitle: string;
  whatClientThinks: string;
  whatUsuallyHappens: string[];
  whatWeDo: string[];
  keywordsLine: string;
  image: {
    src: string;
    alt: string;
    title?: string;
    desc?: string;
  };
};

const quickNav = [
  { href: "#sonorizare", label: "Sonorizare" },
  { href: "#conferinte", label: "Conferințe" },
  { href: "#concerte", label: "Concerte / Spectacole" },
  { href: "#mixaj", label: "Regie & Mixaj" },
  { href: "#lumini", label: "Lumini" },
  { href: "#led", label: "Ecrane LED" },
  { href: "#dj", label: "DJ" },
  { href: "#scena", label: "Scenă" },
  { href: "#booking", label: "Booking artiști" },
  { href: "#logistica", label: "Logistică" },
];

const serviceBlocks: ServiceBlock[] = [
  {
    id: "sonorizare",
    title: "Sonorizare profesională pentru evenimente în Iași și România",
    subtitle:
      "Nu „punem boxe”. Proiectăm un sistem PA potrivit locației, îl montăm corect și îl calibrăm pentru un sunet clar, uniform și cu risc redus de microfonie.",
    whatClientThinks:
      "„Vreau și eu niște boxe și niște microfoane… și să nu fie scumpe.”",
    whatUsuallyHappens: [
      "O „pădure de boxe” amplasate la întâmplare (tare în față, gol în spate).",
      "Sunet agresiv, distorsiuni la volum, microfonii la discursuri.",
      "Fără calibrare reală: doar „mai încet / mai tare”.",
    ],
    whatWeDo: [
      "Alegem sistemul potrivit locației (inclusiv soluții premium: d&b audiotechnik) și dimensionăm corect.",
      "Montaj corect: acoperire uniformă, aliniere și optimizare FOH & monitor.",
      "Măsurători acustice cu microfon de măsură (Isemcon / UMIK-1) și Smaart, REW sau Open Sound Meter: aliniere, egalizare și controlul microfoniei.",
    ],
    keywordsLine:
      "Disponibil în Iași și la nivel național: sistem PA dimensionat pentru locație, măsurători acustice și sunetist pentru operarea evenimentului.",
    image: {
      src: "/servicii/pa-db.jpg",
      alt: "Proiectare sistem PA (d&b) – simulare / optimizare acoperire",
      title: "Proiectare & dimensionare PA",
      desc: "Simulare / planificare corectă înainte de montaj.",
    },
  },

  {
    id: "conferinte",
    title: "Sonorizare conferințe și evenimente corporate (panel / prezentări / Q&A)",
    subtitle:
      "La corporate nu ai voie să „ghicești”: voce clară, volum uniform, controlul microfoniei și al momentelor (intro, panel, Q&A).",
    whatClientThinks:
      "„Avem o conferință: câteva microfoane și un sistem… să se audă.”",
    whatUsuallyHappens: [
      "Voce neclară, volum inegal în sală, microfonii la întrebări.",
      "Predare microfon haotic, Q&A fără control, întârzieri și stres.",
      "Fără operator dedicat pe speech și fără proceduri pe panel.",
    ],
    whatWeDo: [
      "Setup dedicat pentru speech: tipul de microfon potrivit (handheld / lavalieră / headset), poziționare și gain-structure corecte.",
      "Operator audio pentru conferință: control în timp real pe vorbitori, panel și Q&A.",
      "Integrare cu prezentări (HDMI), LED / proiecție, muzică intro/outro și înregistrare/livestream la cerere.",
    ],
    keywordsLine:
      "Soluții pentru conferințe în Iași și România: microfoane, sonorizare pentru discursuri și integrarea prezentărilor.",
    image: {
      src: "/servicii/conferinta-congres.jpg",
      alt: "Conferință / congres: setup audio pentru speech și prezentări",
      title: "Corporate & conferințe",
      desc: "Speech clar, control pe Q&A și momente.",
    },
  },

  {
    id: "concerte",
    title: "Sonorizare concerte, festivaluri și trupe live – producție tehnică completă",
    subtitle:
      "La show-uri nu e despre „tare”. E despre impact și control: PA dimensionat corect, mixaj coerent, monitoare ok și un setup care ține tot evenimentul.",
    whatClientThinks:
      "„Avem o trupă / un spectacol… puneți voi un sistem și merge.”",
    whatUsuallyHappens: [
      "PA subdimensionat sau montat greșit: goluri în sală, bubuială în față.",
      "Soundcheck scurt / improvizat, monitoare slabe, feedback și stres pe scenă.",
      "Fără plan tehnic: intrări, patch, routing, comunicare scenă–FOH.",
    ],
    whatWeDo: [
      "Planificare tehnică: input list / stage plot, patching, timpi de soundcheck, FOH & monitor.",
      "Sistem PA dimensionat și aliniat pentru public + scenă (uniform, clar, headroom).",
      "Operatori dedicați + disciplină de show: control pe momente, schimbări, guest-uri, prezentatori.",
    ],
    keywordsLine:
      "Producție tehnică pentru concerte și festivaluri, cu sisteme PA dimensionate și echipă de operare FOH și monitoare.",
    image: {
      src: "/servicii/concert2.jpg",
      alt: "Concert / spectacol: producție tehnică completă (sunet, scenă, lumini)",
      title: "Concerte & spectacole",
      desc: "Show controlat: sunet, scenă și momente.",
    },
  },

  {
    id: "mixaj",
    title: "Sunetist și regie audio – mixaj live FOH",
    subtitle:
      "Diferența majoră nu e doar echipamentul, ci controlul: mixaj în timp real + procesare serioasă, aplicată în live.",
    whatClientThinks: "„Dacă e mixer, se aude bine, nu?”",
    whatUsuallyHappens: [
      "Mixaj minimal: voce prea tare / muzică prea tare / instrumente neclare.",
      "Sunet obositor, fără definire și consistență.",
      "Procesare puțină sau haotică.",
    ],
    whatWeDo: [
      "Mixer digital + operator dedicat: ajustări în timp real, pe scenă și în sală.",
      "Procesare avansată pentru live (workflow tip studio, aplicat controlat).",
      "Stabilitate și routing profesionist (unde e nevoie).",
    ],
    keywordsLine:
      "Servicii de sunetist în Iași și România: mixaj live, regie audio și procesare VST multicanal, în funcție de proiect.",
    image: {
      src: "/servicii/mixer-digital.jpg",
      alt: "Mixer digital pentru mixaj live la evenimente",
      title: "Mixer digital (mixaj live)",
      desc: "Control în timp real pe vocale, muzică și trupă.",
    },
  },

  {
    id: "lumini",
    title: "Lumini profesionale de scenă și iluminat ambiental",
    subtitle:
      "Lumina bună nu e despre „aparate multe”. E despre design + control: momente, tranziții, atmosferă.",
    whatClientThinks: "„Niște lumini… orice, să fie.”",
    whatUsuallyHappens: [
      "Aparate pe schelă care fac ce „vor” toată noaptea.",
      "Fără accent pe momente (intrare, toast, show).",
      "Aspect neuniform și obositor.",
    ],
    whatWeDo: [
      "Design adaptat locației + programului artistic (scenă vs ambient).",
      "Control DMX profesional (consolă + operator dedicat).",
      "La evenimente complexe: programare avansată și, la cerere, simulări 3D.",
    ],
    keywordsLine:
      "Iluminat de scenă și ambiental pentru evenimente, cu programare DMX și operator dedicat.",
    image: {
      src: "/servicii/console-lights.jpg",
      alt: "Consolă lumini pentru control DMX la evenimente",
      title: "Control lumini (DMX)",
      desc: "Lumini programate pe momente, nu random.",
    },
  },

  {
    id: "led",
    title: "Închiriere ecrane LED și grafică vizuală live",
    subtitle:
      "Un LED bun nu rulează o poză în loop. Devine parte din show: branding, intro-uri, feed live, conținut adaptat în timp real.",
    whatClientThinks: "„Un ecran LED de X/Y metri.”",
    whatUsuallyHappens: [
      "Ecran pus „unde încape” — vizibilitate slabă, proporții urâte.",
      "Rulează aceeași poză/video, fără legătură cu momentul.",
      "Fără operator: nu se adaptează nimic la ce se întâmplă.",
    ],
    whatWeDo: [
      "Montaj și dimensionare pentru aspect & vizibilitate (indoor/outdoor).",
      "Operator video + grafică în timp real (Resolume Arena).",
      "Integrare HDMI/camere/live feed, branding și scenografie vizuală coerentă.",
    ],
    keywordsLine:
      "Ecrane LED indoor și outdoor pentru evenimente în Iași și România, cu operare video în Resolume Arena.",
    image: {
      src: "/servicii/led-resolume.jpg",
      alt: "Ecran LED cu control de conținut în timp real",
      title: "LED + content live",
      desc: "Content adaptat momentului, nu loop static.",
    },
  },
];

const citiesLine =
  "Cu baza în Iași, lucrăm în Moldova și în întreaga Românie, inclusiv în Bacău, Vaslui, Neamț, Suceava, Botoșani, Roman, Huși, București și Constanța, în funcție de proiect.";

export default function Page() {
  return (
    <main className="relative min-h-screen text-white">
      <div className="relative z-10 pt-20 md:pt-24">
        {/* INTRO */}
        <section className="mx-auto max-w-6xl px-8 md:px-10 py-14 md:py-16">
          <h1 className="text-3xl md:text-5xl font-medium leading-tight">
            Sonorizare și producție tehnică pentru evenimente în Iași și România
            <span className="text-amber-300">.</span>
          </h1>

          <p className="mt-6 text-zinc-300 max-w-4xl leading-relaxed">
            ANDYmedia – Event Pro Rentals oferă servicii profesionale pentru concerte, festivaluri, conferințe, evenimente corporate și private:{" "}
            <strong>sonorizare</strong>, <strong>conferințe</strong>,{" "}
            <strong>concerte / spectacole</strong>, <strong>lumini</strong>,{" "}
            <strong>ecrane LED</strong>, <strong>scenă</strong>, <strong>DJ</strong>,
            operatori tehnici, transport, montaj, consultanță și{" "}
            <strong>booking artistic</strong>.
          </p>

          <p className="mt-4 text-zinc-300 max-w-4xl leading-relaxed">
            Activitatea tehnică este coordonată de{" "}
            <a
              href={SITE.professionalUrl}
              className="font-semibold text-amber-300 hover:text-amber-200 transition"
            >
              Andy Stoica
            </a>
            {" "}(Andi Stoica), cunoscut și ca <strong>ANDYmusic</strong>,
            sunetist și inginer de sunet din Iași, activ în România.
            Nu închiriezi doar echipamente: primești o soluție tehnică adaptată
            evenimentului, cu <strong>sunet calibrat</strong>,
            <strong> lumini programate</strong> și <strong>vizualuri sincronizate</strong>.
          </p>

          {/* QUICK NAV */}
          <div className="mt-10 flex flex-wrap gap-2">
            {quickNav.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-zinc-200 hover:bg-white/10 transition"
              >
                {item.label}
              </a>
            ))}
          </div>

          {/* CTA */}
          <div className="mt-10 flex flex-col sm:flex-row gap-3">
            <Link
              href="/cere-oferta"
              className="inline-flex items-center justify-center gap-2 rounded-md bg-amber-400 px-6 py-3 text-black font-medium hover:bg-amber-300 transition"
            >
              Cere ofertă
            </Link>

            <Link
              href="/echipamente"
              className="inline-flex items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 px-6 py-3 text-zinc-200 hover:bg-white/10 transition"
            >
              Vezi echipamentele
            </Link>

            <Link
              href="/parteneri"
              className="inline-flex items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 px-6 py-3 text-zinc-200 hover:bg-white/10 transition"
            >
              Parteneri (DJ & artiști)
            </Link>

            <Link
              href="/portofoliu"
              className="inline-flex items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 px-6 py-3 text-zinc-200 hover:bg-white/10 transition"
            >
              Vezi portofoliu
            </Link>
          </div>
        </section>

        {/* BLOCURI (cu imagini + zoom) */}
        <ServicesZoomClient serviceBlocks={serviceBlocks} />

        {/* DJ / SCENA / BOOKING */}
        <section className="mx-auto max-w-6xl px-8 md:px-10 pb-16 space-y-10">
          {/* DJ */}
          <div id="dj" className="rounded-2xl border border-white/10 bg-white/5 p-8 md:p-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7">
                <h2 className="text-2xl md:text-3xl font-medium">
                  DJ evenimente – adaptat cerințelor reale și publicului țintă
                </h2>

                <p className="mt-4 text-zinc-300 max-w-4xl leading-relaxed">
                  Un DJ bun nu înseamnă “muzică tare” sau “playlist la întâmplare”.
                  Înseamnă <strong>muzică adaptată publicului majoritar</strong> de la
                  eveniment și momentelor reale (intrare, dinner, party, after).
                </p>

                <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-white/10 bg-black/20 p-5">
                    <p className="text-sm text-zinc-400">De ce e important:</p>
                    <ul className="mt-3 space-y-2 text-zinc-200 list-disc list-inside">
                      <li>Public diferit = atmosferă diferită (vârstă, stil, energie)</li>
                      <li>Flow pe momente (nu “piese bune”, ci piese potrivite)</li>
                      <li>Intervenție în timp real: citirea sălii și ajustare</li>
                    </ul>
                  </div>

                  <div className="rounded-xl border border-amber-300/30 bg-amber-300/10 p-5">
                    <p className="text-sm text-amber-200">Ce facem noi:</p>
                    <ul className="mt-3 space-y-2 text-zinc-100 list-disc list-inside">
                      <li>Recomandăm DJ-ul potrivit, în funcție de publicul real</li>
                      <li>Aliniem cerințele muzicale cu atmosfera dorită</li>
                      <li>Integrare tehnică completă: sunet, lumini și LED</li>
                    </ul>
                  </div>
                </div>

                <div className="mt-7 flex flex-col sm:flex-row gap-3">
                  <Link
                    href="/parteneri"
                    className="inline-flex items-center justify-center gap-2 rounded-md bg-amber-400 px-6 py-3 text-black font-medium hover:bg-amber-300 transition"
                  >
                    Vezi parteneri DJ
                  </Link>

                  <Link
                    href="/cere-oferta"
                    className="inline-flex items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 px-6 py-3 text-zinc-200 hover:bg-white/10 transition"
                  >
                    Cere recomandare DJ
                  </Link>

                  <Link
                    href="/echipamente"
                    className="inline-flex items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 px-6 py-3 text-zinc-200 hover:bg-white/10 transition"
                  >
                    Vezi echipamentele
                  </Link>
                </div>

                <p className="mt-4 text-sm text-zinc-400">
                  Recomandăm DJ pentru nunți, petreceri private și evenimente corporate în Iași și în alte orașe, în funcție de proiect.
                </p>
              </div>

              <div className="lg:col-span-5">
                <ZoomSingleCard
                  src="/servicii/dj-pioneer.jpg"
                  alt="Pupitru DJ Pioneer – setup DJ pentru evenimente"
                  label="Setup DJ (Pioneer)"
                  hint="Detalii setup + control pe tranziții și energie."
                />
              </div>
            </div>
          </div>

          {/* SCENA */}
          <div id="scena" className="rounded-2xl border border-white/10 bg-white/5 p-8 md:p-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7">
                <h2 className="text-2xl md:text-3xl font-medium">
                  Scenă, podium, rigging & schelă lumini – dimensionate corect
                </h2>

                <p className="mt-4 text-zinc-300 max-w-4xl leading-relaxed">
                  Scena nu e “o bucată de podium”. E o decizie tehnică: trebuie să fie
                  <strong> adaptată locației</strong>, <strong>numărului de persoane</strong>,
                  tipului de eveniment și cerințelor artistice (trupă, DJ, conferință).
                </p>

                <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-white/10 bg-black/20 p-5">
                    <p className="text-sm text-zinc-400">De ce contează:</p>
                    <ul className="mt-3 space-y-2 text-zinc-200 list-disc list-inside">
                      <li>Vizibilitate pentru public (sală / outdoor)</li>
                      <li>Siguranță (structură, încărcare, cablare, acces)</li>
                      <li>Dimensiune corectă pentru artiști & echipamente</li>
                    </ul>
                  </div>

                  <div className="rounded-xl border border-amber-300/30 bg-amber-300/10 p-5">
                    <p className="text-sm text-amber-200">Ce facem noi:</p>
                    <ul className="mt-3 space-y-2 text-zinc-100 list-disc list-inside">
                      <li>Recomandăm dimensiunea scenei în funcție de locație și setup</li>
                      <li>Montaj/demontaj + plan de cablare și organizare backstage</li>
                      <li>Integrare cu lumini/LED/sunet pentru un aspect “pro”</li>
                    </ul>
                  </div>
                </div>

                <div className="mt-7 flex flex-col sm:flex-row gap-3">
                  <Link
                    href="/echipamente"
                    className="inline-flex items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 px-6 py-3 text-zinc-200 hover:bg-white/10 transition"
                  >
                    Vezi echipamentele
                  </Link>

                  <Link
                    href="/cere-oferta"
                    className="inline-flex items-center justify-center gap-2 rounded-md bg-amber-400 px-6 py-3 text-black font-medium hover:bg-amber-300 transition"
                  >
                    Cere ofertă scenă
                  </Link>
                </div>

                <p className="mt-4 text-sm text-zinc-400">
                  Soluții de scenă, podium și schelă pentru lumini, adaptate locației și cerințelor tehnice ale evenimentului.
                </p>
              </div>

              <div className="lg:col-span-5">
                <ZoomSingleCard
                  src="/servicii/scena-1.jpg"
                  alt="Scenă / podium scenă pentru evenimente"
                  label="Scenă modulară (exemplu real)"
                  hint="Dimensiune și poziționare adaptate locației și publicului."
                />
              </div>
            </div>
          </div>

          {/* BOOKING */}
          <div id="booking" className="rounded-2xl border border-white/10 bg-white/5 p-8 md:p-10">
            <h2 className="text-2xl md:text-3xl font-medium">
              Booking artiști & impresariat – recomandări prin parteneri
            </h2>

            <p className="mt-4 text-zinc-300 max-w-4xl leading-relaxed">
              La booking contează două lucruri: <strong>artistul potrivit</strong> și
              <strong> coordonarea tehnică</strong> (input list, backline, soundcheck, logistică).
              Lucrăm cu <strong>parteneri artistici</strong> și coordonăm cerințele
              tehnice ale spectacolului, în funcție de proiect.
            </p>

            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-white/10 bg-black/20 p-5">
                <p className="text-sm text-zinc-400">Ce primești:</p>
                <ul className="mt-3 space-y-2 text-zinc-200 list-disc list-inside">
                  <li>Recomandare artist / trupă potrivită evenimentului și bugetului</li>
                  <li>Coordonare tehnică pentru un show fără improvizații</li>
                  <li>Planificare: timpi, soundcheck, necesar tehnic</li>
                </ul>
              </div>

              <div className="rounded-xl border border-amber-300/30 bg-amber-300/10 p-5">
                <p className="text-sm text-amber-200">Recomandări prin partenerii ANDYmedia:</p>
                <ul className="mt-3 space-y-2 text-zinc-100 list-disc list-inside">
                  <li>DJ recomandați (pe stiluri / tip eveniment)</li>
                  <li>Artiști & trupe live (nunți / corporate / show-uri)</li>
                  <li>Recomandări + exemple reale (cu portofoliu)</li>
                </ul>
              </div>
            </div>

            <div className="mt-7 flex flex-col sm:flex-row gap-3">
              <Link
                href="/parteneri"
                className="inline-flex items-center justify-center gap-2 rounded-md bg-amber-400 px-6 py-3 text-black font-medium hover:bg-amber-300 transition"
              >
                Vezi parteneri (DJ & artiști)
              </Link>

              <Link
                href="/cere-oferta"
                className="inline-flex items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 px-6 py-3 text-zinc-200 hover:bg-white/10 transition"
              >
                Cere recomandare booking
              </Link>

              <Link
                href="/echipamente"
                className="inline-flex items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 px-6 py-3 text-zinc-200 hover:bg-white/10 transition"
              >
                Vezi echipamentele
              </Link>
            </div>

            <p className="mt-4 text-sm text-zinc-400">
              Descoperă oferta de{" "}<Link href="/booking" className="text-amber-300 hover:text-amber-200 transition">booking artiști</Link>{" "}și recomandările de trupe live pentru evenimente în Iași și România.
            </p>
          </div>

          {/* LOGISTICA */}
          <div id="logistica" className="rounded-2xl border border-white/10 bg-white/5 p-8 md:p-10">
            <h2 className="text-2xl md:text-3xl font-medium">Logistică & echipă tehnică</h2>
            <ul className="mt-6 space-y-2 text-zinc-300 list-disc list-inside">
              <li>Transport echipamente (auto 3.5T), montaj și demontaj</li>
              <li>Personal tehnic specializat (audio, lumini, LED, scenă)</li>
              <li>Planificare, cablare, siguranță, coordonare pe eveniment</li>
              <li>Consultanță pentru alegerea soluției potrivite</li>
            </ul>
            <p className="mt-4 text-zinc-400 text-sm max-w-4xl">{citiesLine}</p>
          </div>

          {/* CTA final */}
          <div className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/5 to-white/0 p-8 md:p-10">
            <h2 className="text-2xl md:text-3xl font-medium">
              Ai o conferință / eveniment corporate sau un spectacol?
            </h2>
            <p className="mt-4 text-zinc-300 max-w-3xl leading-relaxed">
              Îți propunem un setup dedicat (speech / show) cu operatori și integrare completă:
              sunet, lumini, LED și scenă — dimensionate corect.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <Link
                href="/cere-oferta"
                className="inline-flex items-center justify-center gap-2 rounded-md bg-amber-400 px-6 py-3 text-black font-medium hover:bg-amber-300 transition"
              >
                Cere ofertă
              </Link>
              <Link
                href="/echipamente"
                className="inline-flex items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 px-6 py-3 text-zinc-200 hover:bg-white/10 transition"
              >
                Vezi echipamentele
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
