
import type { Metadata } from "next";
import PartnersClient from "./PartnersClient";
import { getEditorPartners } from "@/sanity/local-editorial";
import { SITE, SITE_URL } from "@/app/data/site";

const SEO_TITLE =
  "Parteneri și booking artiști – Trupe live, DJ și formații";

const SEO_DESCRIPTION =
  "Descoperă artiștii și partenerii ANDYmedia: trupe live, formații, soliști, DJ, servicii foto-video și colaborări artistice pentru concerte, festivaluri, evenimente private și corporate în Iași și România.";

export const metadata: Metadata = {
  title: SEO_TITLE,

  description: SEO_DESCRIPTION,

  alternates: {
    canonical: "/parteneri",
  },

  openGraph: {
    title: `${SEO_TITLE} | ${SITE.brand}`,

    description: SEO_DESCRIPTION,

    url: `${SITE_URL}/parteneri`,

    siteName: SITE.brand,

    locale: "ro_RO",

    type: "website",

    images: [
      {
        url: `${SITE_URL}/og/schela-lumini-iasi.jpg`,
        width: 1200,
        height: 630,
        alt: "ANDYmedia – Parteneri și booking artiști România",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",

    title: `${SEO_TITLE} | ${SITE.brand}`,

    description: SEO_DESCRIPTION,

    images: [
      `${SITE_URL}/og/schela-lumini-iasi.jpg`,
    ],
  },

  robots: {
    index: true,
    follow: true,
  },
};

export default async function ParteneriPage() {
  const partners = await getEditorPartners();
  return (
    <main className="relative min-h-screen text-white">
      <div className="relative z-10 pt-24 md:pt-28">
        <PartnersClient baseUrl={SITE_URL} partners={partners} />
      </div>
    </main>
  );
}
