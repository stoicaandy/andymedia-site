import {pageCopy} from "@/sanity/page-copy";

import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import RequestForm from "./RequestForm";
import { SITE } from "@/app/data/site";
import { getEntries } from "@/sanity/content";
import { getEditorPage } from "@/sanity/local-editorial";

const SEO_TITLE =
  "Contact și cerere ofertă – Sonorizare, lumini și LED";

const SEO_DESCRIPTION =
  "Solicită o ofertă personalizată de la ANDYmedia pentru sonorizare profesională, lumini de scenă, ecrane LED, scenotehnică și producție tehnică pentru evenimente în Iași și România.";

const OG_IMAGE = "/og/schela-lumini-iasi.jpg";

const originalMetadata: Metadata = {
  title: SEO_TITLE,

  description: SEO_DESCRIPTION,

  alternates: {
    canonical: `${SITE.url}/cere-oferta`,
  },

  openGraph: {
    title: `${SEO_TITLE} | ${SITE.brand}`,

    description: SEO_DESCRIPTION,

    url: `${SITE.url}/cere-oferta`,

    siteName: SITE.brand,

    type: "website",

    locale: "ro_RO",

    images: [
      {
        url: `${SITE.url}${OG_IMAGE}`,
        width: 1200,
        height: 630,
        alt: "ANDYmedia – Contact și ofertare producție tehnică pentru evenimente",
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

export default async function CereOfertaPage() {
  const editorial = await getEditorPage("cere-oferta");
  const offers = (await getEntries("offer")).map(({ slug, title }) => ({ slug, title }));
  const pageSchema = {
    "@context": "https://schema.org",

    "@type": "ContactPage",

    "@id": `${SITE.url}/cere-oferta#webpage`,

    url: `${SITE.url}/cere-oferta`,

    name: "Contact și cerere ofertă ANDYmedia",

    description: SEO_DESCRIPTION,

    inLanguage: "ro-RO",

    isPartOf: {
      "@id": `${SITE.url}/#website`,
    },

    mainEntity: {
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

      <div className="relative z-10 pt-20 md:pt-24">
        <section>
          <div className="mx-auto max-w-6xl px-6 md:px-10 pt-6 pb-6 md:pt-7 md:pb-7">

            <div className="flex items-end justify-between gap-6">

              <div>
                <p className="text-[11px] uppercase tracking-[0.26em] text-zinc-200/70">{editorial?.copy?.copy8948865637b0 || pageCopy["cere-oferta"].copy8948865637b0}</p>

                <h1 className="mt-2 text-xl md:text-2xl font-medium leading-tight text-white/95">
                  {editorial?.title || "Cere ofertă"}{" "}
                  <span className="text-brand">.</span>
                </h1>

                <p className="mt-1 text-sm text-zinc-300/85 leading-snug max-w-2xl">
                  {editorial?.description || "Spune-ne detaliile evenimentului tău. Revenim rapid cu disponibilitate și o soluție tehnică adaptată proiectului."}
                </p>

                <p className="mt-2 text-xs text-zinc-300/70">
                  Sonorizare · Lumini · LED · Scenă · Broadcast
                  {" — "}
                  Iași și România
                </p>
              </div>

              {/* BACK DESKTOP */}
              <Link
                href="/#oferte"
                className="hidden md:inline-flex rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm hover:bg-white/10 transition"
              >{editorial?.copy?.copy6913e2639ae4 || pageCopy["cere-oferta"].copy6913e2639ae4}</Link>

            </div>

            <div className="mt-4">
              <Suspense
                fallback={
                  <div className="text-sm text-zinc-300/85">
                    Se încarcă...
                  </div>
                }
              >
                <RequestForm offers={offers} />
              </Suspense>
            </div>

          </div>
        </section>

        {/* FOOTER */}
        <footer className="border-t border-white/5 [@media(max-height:820px)]:hidden">
          <div className="mx-auto max-w-6xl px-6 md:px-10 py-5">

            <div className="text-xs text-gray-400">

              <span className="text-white/90 font-medium">{editorial?.copy?.copy5258bebbe3d4 || pageCopy["cere-oferta"].copy5258bebbe3d4}</span>

              <span className="mx-2 text-white/20">•</span>

              <span>{editorial?.copy?.copyb3404bebe204 || pageCopy["cere-oferta"].copyb3404bebe204}</span>

            </div>
          </div>
        </footer>

      </div>
    </main>
  );
}

export async function generateMetadata():Promise<Metadata>{
  const page=await getEditorPage("cere-oferta");
  if(!page?.seoTitle&&!page?.seoDescription)return originalMetadata;
  const overrides={...(page.seoTitle?{title:page.seoTitle}:{}),...(page.seoDescription?{description:page.seoDescription}:{})};
  return {...originalMetadata,...overrides,openGraph:{...originalMetadata.openGraph,...overrides},twitter:{...originalMetadata.twitter,...overrides}};
}
