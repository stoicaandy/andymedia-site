
import type { Metadata } from "next";
import Link from "next/link";
import PortfolioGrid from "@/app/components/PortfolioGrid";
import { getPortfolio } from "@/sanity/portfolio-content";
import { portfolioCard } from "@/sanity/portfolio-present";
import { SITE } from "@/app/data/site";

const SEO_TITLE =
  "Portofoliu – Concerte, spectacole și evenimente corporate";

const SEO_DESCRIPTION =
  "Descoperă portofoliul ANDYmedia: producție tehnică, sonorizare profesională, lumini de scenă, ecrane LED și broadcast pentru concerte, festivaluri, spectacole, conferințe și evenimente corporate în Iași și România.";

const OG_IMAGE = "/og/schela-lumini-iasi.jpg";

export const metadata: Metadata = {
  title: SEO_TITLE,

  description: SEO_DESCRIPTION,

  alternates: {
    canonical: `${SITE.url}/portofoliu`,
  },

  openGraph: {
    title: `${SEO_TITLE} | ${SITE.brand}`,

    description: SEO_DESCRIPTION,

    url: `${SITE.url}/portofoliu`,

    siteName: SITE.brand,

    type: "website",

    locale: "ro_RO",

    images: [
      {
        url: `${SITE.url}${OG_IMAGE}`,
        width: 1200,
        height: 630,
        alt: "ANDYmedia – portofoliu de producție tehnică pentru concerte, spectacole și evenimente corporate",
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

export default async function Page() {
  const portfolioItems = await Promise.all((await getPortfolio()).map(portfolioCard));
  const pageSchema = {
    "@context": "https://schema.org",

    "@type": "CollectionPage",

    "@id": `${SITE.url}/portofoliu#webpage`,

    url: `${SITE.url}/portofoliu`,

    name: `${SEO_TITLE} | ${SITE.brand}`,

    description: SEO_DESCRIPTION,

    inLanguage: "ro-RO",

    isPartOf: {
      "@id": `${SITE.url}/#website`,
    },

    about: {
      "@id": `${SITE.url}/#organization`,
    },

    publisher: {
      "@id": `${SITE.url}/#organization`,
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

      <div className="relative z-10 pt-16 md:pt-20">

        {/* HERO */}
        <section className="mx-auto max-w-6xl px-8 md:px-10 py-10 md:py-12">

          <h1 className="text-3xl md:text-4xl font-medium">
            Portofoliu{" "}
            <span className="text-amber-300">.</span>
          </h1>

          <p className="mt-4 text-zinc-300 max-w-3xl leading-relaxed">
            O selecție de proiecte și evenimente realizate
            de ANDYmedia – Event Pro Rentals.
            Concerte, festivaluri, spectacole, conferințe,
            evenimente corporate și producții private.
          </p>

          <p className="mt-3 text-zinc-300 max-w-3xl leading-relaxed">
            Sonorizare profesională, mixaj live FOH,
            lumini de scenă, ecrane LED, scenotehnică,
            DJ, broadcast și operare tehnică.
            Fiecare proiect reflectă abordarea noastră:
            control, claritate și calitatea execuției.
          </p>

          <p className="mt-3 text-sm text-zinc-400 tracking-wide">
            Iași · Moldova · România
          </p>

          <div className="mt-5 flex flex-wrap gap-3">

            <Link
              href="/cere-oferta"
              className="inline-flex items-center gap-2 rounded-md bg-amber-400 px-5 py-3 text-black font-medium hover:bg-amber-300 transition"
            >
              Cere ofertă
            </Link>

            <Link
              href="/servicii"
              className="inline-flex items-center gap-2 rounded-md border border-white/15 bg-white/5 px-5 py-3 text-zinc-200 hover:bg-white/10 transition"
            >
              Descoperă serviciile
            </Link>

            <Link
              href="/echipamente"
              className="inline-flex items-center gap-2 rounded-md border border-white/15 bg-white/5 px-5 py-3 text-zinc-200 hover:bg-white/10 transition"
            >
              Vezi echipamentele
            </Link>

          </div>
        </section>

        {/* GRID */}
        <section
          aria-label="Portofoliu proiecte și evenimente ANDYmedia"
          className="mx-auto max-w-6xl px-8 md:px-10 pb-12 md:pb-14"
        >
          <PortfolioGrid items={portfolioItems} />
        </section>

      </div>
    </main>
  );
}
