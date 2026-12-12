
import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/app/data/site";
import Image from "next/image";
import { imageUrl } from "@/sanity/images";
import { getEditorPage } from "@/sanity/local-editorial";

const SEO_TITLE =
  "Despre noi – Producție tehnică și inginerie audio Iași";

const SEO_DESCRIPTION =
  "Descoperă ANDYmedia – Event Pro Rentals, echipă coordonată de Andy Stoica, sunetist și inginer de sunet din Iași. Sonorizare profesională, lumini, LED, scenotehnică și producție tehnică în România.";

const OG_IMAGE = "/og/schela-lumini-iasi.jpg";

export const metadata: Metadata = {
  title: SEO_TITLE,

  description: SEO_DESCRIPTION,

  alternates: {
    canonical: `${SITE.url}/despre-noi`,
  },

  openGraph: {
    type: "website",
    siteName: SITE.brand,
    locale: "ro_RO",

    title: `${SEO_TITLE} | ${SITE.brand}`,

    description: SEO_DESCRIPTION,

    url: `${SITE.url}/despre-noi`,

    images: [
      {
        url: `${SITE.url}${OG_IMAGE}`,
        width: 1200,
        height: 630,
        alt: "ANDYmedia – producție tehnică profesională pentru evenimente în Iași și România",
        type: "image/jpeg",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    title: `${SEO_TITLE} | ${SITE.brand}`,
    description: SEO_DESCRIPTION,
    images: [`${SITE.url}${OG_IMAGE}`],
  },
};

export default async function DespreNoiPage() {
  const editorial = await getEditorPage("despre-noi");
  const profilePhoto = imageUrl(editorial?.photo,1000);
  const pageSchema = {
    "@context": "https://schema.org",
    "@type": "AboutPage",

    "@id": `${SITE.url}/despre-noi#webpage`,

    url: `${SITE.url}/despre-noi`,

    name: "Despre ANDYmedia – Event Pro Rentals",

    description: SEO_DESCRIPTION,

    inLanguage: "ro-RO",

    isPartOf: {
      "@id": `${SITE.url}/#website`,
    },

    mainEntity: {
      "@id": `${SITE.url}/#organization`,
    },

    mentions: {
      "@id": "https://andystoica.ro/#person",
    },
  };

  return (
    <main className="relative min-h-screen text-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(pageSchema).replace(
            /</g,
            "\\u003c"
          ),
        }}
      />

      <div className="relative z-10 pt-20 md:pt-24 pb-12">

        {/* HERO */}
        <section className="border-b border-white/5">
          <div className="mx-auto max-w-6xl px-8 md:px-10 pt-10 pb-10 md:pt-12 md:pb-12">

            <p className="text-[12px] md:text-sm uppercase tracking-[0.26em] text-zinc-200/85">
              Despre ANDYmedia – Event Pro Rentals
            </p>

            <h1 className="mt-3 text-2xl md:text-3xl lg:text-4xl font-medium leading-tight text-white/95 max-w-4xl">
              {editorial?.title || "Producție tehnică pentru evenimente, construită pe control, claritate și execuție impecabilă."}
            </h1>
            {profilePhoto && <div className="relative mt-5 aspect-[16/9] max-w-2xl overflow-hidden rounded-xl">
              <Image src={profilePhoto} alt={editorial?.photo?.alt ?? "Profil ANDYmedia"} fill sizes="(max-width: 700px) 100vw, 672px" className="object-cover"
                style={{objectPosition: `${(editorial?.photo?.hotspot?.x ?? .5)*100}% ${(editorial?.photo?.hotspot?.y ?? .5)*100}%`}} />
            </div>}

            <p className="mt-4 max-w-3xl text-sm md:text-base text-zinc-300/85 leading-snug">
              {editorial?.description || <>ANDYmedia oferă servicii profesionale de sonorizare,
              lumini de scenă, ecrane LED, scenotehnică și broadcast
              pentru evenimente în care fiecare detaliu tehnic contează,
              de la primul minut până la ultimul aplauz.
              Lucrăm organizat, previzibil și adaptat fiecărui proiect,
              indiferent de complexitate.</>}
            </p>

            <p className="mt-3 text-sm text-zinc-300/80 tracking-wide">
              Iași · Moldova · România
            </p>

            <div className="mt-7 flex flex-wrap gap-4">
              <Link
                href="/cere-oferta"
                className="brand-primary rounded-xl border px-6 py-3 text-sm transition"
              >
                Cere ofertă
              </Link>

              <Link
                href="/echipamente"
                className="rounded-xl border border-white/15 bg-white/5 px-6 py-3 text-sm hover:border-brand/50 hover:bg-white/10 transition"
              >
                Vezi echipamente
              </Link>
            </div>
          </div>
        </section>

        {/* CONTENT */}
        <section className="border-b border-white/5">
          <div className="mx-auto max-w-6xl px-8 md:px-10 py-12 md:py-14">

            <div className="grid gap-10 md:grid-cols-2">

              {/* Cine suntem */}
              <div>
                <h2 className="text-lg md:text-xl font-medium text-white/95">
                  Cine suntem <span className="text-brand">.</span>
                </h2>

                <p className="mt-3 text-sm md:text-base text-zinc-300/85 leading-snug">
                  ANDYmedia – Event Pro Rentals este o echipă din Iași,
                  specializată în producție tehnică pentru concerte,
                  festivaluri, spectacole live, conferințe, evenimente
                  corporate și producții speciale la nivel național.
                </p>

                <p className="mt-3 text-sm md:text-base text-zinc-300/85 leading-snug">
                  Activitatea tehnică este coordonată de{" "}
                  <a
                    href={SITE.professionalUrl}
                    className="text-brand hover:text-brand transition"
                  >
                    Andy Stoica
                  </a>
                  , sunetist și inginer de sunet, specializat în mixaj
                  live, Front of House (FOH), configurarea și optimizarea
                  sistemelor profesionale de sonorizare.
                </p>

                <p className="mt-3 text-sm md:text-base text-zinc-300/85 leading-snug">
                  Ne concentrăm pe siguranța tehnică, calitatea
                  execuției și controlul fiecărui element al producției.
                  Nu lucrăm pe pachete standard. Fiecare proiect este
                  analizat în funcție de spațiu, public, cerințe
                  artistice și obiective.
                </p>
              </div>

              {/* Ce facem */}
              <div>
                <h2 className="text-lg md:text-xl font-medium text-white/95">
                  Ce facem <span className="text-brand">.</span>
                </h2>

                <ul className="mt-4 space-y-2 text-sm md:text-base text-zinc-200/85">
                  {[
                    "Sonorizare profesională, sisteme PA și monitorizare",
                    "Inginerie audio, regie de sunet și mixaj live FOH",
                    "Lumini profesionale de scenă și iluminat ambiental",
                    "Închiriere ecrane LED și producție video",
                    "Scenotehnică, scenă și structuri",
                    "Broadcast, livestream și producții live / studio",
                    "Booking artiști și colaborări artistice",
                    "Montaj, operare și suport tehnic pe durata evenimentului",
                  ].map((x) => (
                    <li key={x} className="flex gap-3">
                      <span className="mt-[9px] h-1.5 w-1.5 rounded-full bg-brand/70 shrink-0" />
                      <span>{x}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-5">
                  <Link
                    href="/servicii"
                    className="text-sm text-brand hover:text-brand transition"
                  >
                    Descoperă toate serviciile →
                  </Link>
                </div>
              </div>
            </div>

            {/* Cum lucrăm */}
            <div className="mt-12 rounded-2xl border border-white/10 bg-white/[0.03] p-6 md:p-7">

              <h2 className="text-lg md:text-xl font-medium text-white/95">
                Cum lucrăm <span className="text-brand">.</span>
              </h2>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {[
                  "Analizăm cerințele reale ale evenimentului, locația și riderul tehnic.",
                  "Dimensionăm sistemele de sonorizare, luminile și echipamentele video în funcție de spațiu și public.",
                  "Pregătim, testăm și optimizăm echipamentele înainte de eveniment.",
                  "Asigurăm operare profesională, monitorizare și redundanță acolo unde este necesar.",
                ].map((x) => (
                  <div
                    key={x}
                    className="rounded-2xl border border-white/10 bg-black/20 p-5"
                  >
                    <div className="text-sm text-zinc-200/90 leading-snug">
                      {x}
                    </div>
                  </div>
                ))}
              </div>

              <p className="mt-5 text-sm text-zinc-300/85 italic">
                Preferăm să prevenim problemele, nu să le rezolvăm
                în timpul evenimentului.
              </p>
            </div>

            {/* Inginerie și tehnologie */}
            <div className="mt-12 rounded-2xl border border-white/10 bg-white/[0.03] p-6 md:p-7">

              <h2 className="text-lg md:text-xl font-medium text-white/95">
                Inginerie și tehnologie{" "}
                <span className="text-brand">.</span>
              </h2>

              <p className="mt-4 text-sm md:text-base text-zinc-300/85 leading-relaxed max-w-4xl">
                Abordarea noastră pornește de la inginerie, nu doar
                de la disponibilitatea echipamentelor. Utilizăm sisteme
                profesionale de sonorizare, inclusiv d&amp;b audiotechnik,
                măsurători acustice, analiză de semnal și procesare audio
                digitală pentru optimizarea răspunsului sistemului,
                acoperirii și inteligibilității.
              </p>

              <p className="mt-3 text-sm md:text-base text-zinc-300/85 leading-relaxed max-w-4xl">
                Mixajul live, procesarea audio, controlul luminilor prin
                DMX și operarea conținutului video cu Resolume Arena
                fac parte dintr-un flux tehnic integrat, adaptat
                fiecărei producții.
              </p>

              <p className="mt-4 text-sm text-zinc-300/85 leading-relaxed max-w-4xl">
                Pentru aprofundarea subiectelor de acustică, inginerie
                audio, sisteme de sonorizare și tehnologie, descoperă
                jurnalul tehnic independent{" "}
                <a
                  href={SITE.professionalUrl}
                  className="text-brand hover:text-brand transition"
                >
                  AndyStoica.ro – Sound. Technology. Ideas.
                </a>
              </p>

              <div className="mt-5 flex flex-wrap gap-5">
                <Link
                  href="/echipamente"
                  className="text-sm text-brand hover:text-brand transition"
                >
                  Echipamente profesionale →
                </Link>

                <Link
                  href="/portofoliu"
                  className="text-sm text-brand hover:text-brand transition"
                >
                  Proiecte și portofoliu →
                </Link>
              </div>
            </div>

            {/* De ce noi + Tipuri evenimente */}
            <div className="mt-12 grid gap-10 md:grid-cols-2">

              <div>
                <h2 className="text-lg md:text-xl font-medium text-white/95">
                  De ce ANDYmedia <span className="text-brand">.</span>
                </h2>

                <ul className="mt-4 space-y-2 text-sm md:text-base text-zinc-200/85">
                  {[
                    "Echipamente profesionale, verificate constant",
                    "Inginerie audio și optimizare a sistemelor de sonorizare",
                    "Setup curat, organizat și eficient",
                    "Comunicare clară înainte și în timpul evenimentului",
                    "Flexibilitate în situații neprevăzute",
                    "Execuție discretă, orientată pe rezultat",
                  ].map((x) => (
                    <li key={x} className="flex gap-3">
                      <span className="mt-[9px] h-1.5 w-1.5 rounded-full bg-brand/70 shrink-0" />
                      <span>{x}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h2 className="text-lg md:text-xl font-medium text-white/95">
                  Tipuri de evenimente{" "}
                  <span className="text-brand">.</span>
                </h2>

                <ul className="mt-4 space-y-2 text-sm md:text-base text-zinc-200/85">
                  {[
                    "Evenimente corporate și business",
                    "Conferințe și congrese",
                    "Lansări de produs",
                    "Concerte și festivaluri",
                    "Spectacole și show-uri live",
                    "Nunți și evenimente private",
                    "Producții live / studio / broadcast",
                  ].map((x) => (
                    <li key={x} className="flex gap-3">
                      <span className="mt-[9px] h-1.5 w-1.5 rounded-full bg-brand/70 shrink-0" />
                      <span>{x}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Aria de activitate */}
            <div className="mt-12">

              <h2 className="text-lg md:text-xl font-medium text-white/95">
                Unde lucrăm <span className="text-brand">.</span>
              </h2>

              <p className="mt-3 text-sm md:text-base text-zinc-300/85 leading-relaxed max-w-4xl">
                ANDYmedia are baza operațională în Iași și oferă
                servicii de producție tehnică pentru evenimente în
                întreaga regiune a Moldovei și la nivel național,
                în funcție de cerințele fiecărui proiect.
              </p>

              <p className="mt-3 text-sm text-zinc-300/85 leading-relaxed max-w-4xl">
                Iași, Bacău, Suceava, Botoșani, Neamț, Vaslui,
                București și alte locații din România.
              </p>
            </div>

            {/* CTA final */}
            <div className="mt-12 rounded-2xl border border-brand/20 bg-brand/10 p-6 md:p-7">

              <h3 className="text-lg md:text-xl font-medium text-white/95">
                Ai un eveniment în plan?
              </h3>

              <p className="mt-2 text-sm md:text-base text-zinc-200/85 max-w-3xl leading-snug">
                Spune-ne câteva detalii despre proiectul tău și
                revenim cu o soluție tehnică adaptată, fără obligații.
              </p>

              <div className="mt-5 flex flex-wrap gap-4">

                <Link
                  href="/cere-oferta"
                  className="rounded-xl border border-brand/40 bg-black/25 px-6 py-3 text-sm hover:bg-black/35 transition"
                >
                  Cere ofertă
                </Link>

                <Link
                  href="/echipamente"
                  className="rounded-xl border border-white/15 bg-white/5 px-6 py-3 text-sm hover:border-brand/50 hover:bg-white/10 transition"
                >
                  Vezi echipamente
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="border-t border-white/5">
          <div className="mx-auto max-w-6xl px-8 md:px-10 py-10">
            <div className="text-sm text-gray-400">
              <div className="text-white font-medium">
                ANDYmedia
              </div>

              <div className="mt-1">
                Event production • Technical rentals
              </div>
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
}
