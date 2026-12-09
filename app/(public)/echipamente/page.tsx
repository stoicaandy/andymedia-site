
import type { Metadata } from "next";
import EchipamenteClient from "./EchipamenteClient";
import { SITE } from "@/app/data/site";

const SEO_TITLE =
  "Închiriere echipamente audio, lumini și LED Iași";

const SEO_DESCRIPTION =
  "Echipamente profesionale pentru evenimente: sisteme PA d&b audiotechnik, mixere digitale, microfoane wireless, monitorizare, lumini de scenă, ecrane LED și scenotehnică. ANDYmedia – Iași și România.";

const OG_IMAGE = "/og/schela-lumini-iasi.jpg";

export const metadata: Metadata = {
  title: SEO_TITLE,

  description: SEO_DESCRIPTION,

  alternates: {
    canonical: `${SITE.url}/echipamente`,
  },

  openGraph: {
    title: `${SEO_TITLE} | ${SITE.brand}`,

    description: SEO_DESCRIPTION,

    url: `${SITE.url}/echipamente`,

    siteName: SITE.brand,

    type: "website",

    locale: "ro_RO",

    images: [
      {
        url: `${SITE.url}${OG_IMAGE}`,
        width: 1200,
        height: 630,
        alt: "ANDYmedia – echipamente profesionale de sonorizare, lumini și ecrane LED pentru evenimente",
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

export default function Page() {
  const pageSchema = {
    "@context": "https://schema.org",

    "@type": "CollectionPage",

    "@id": `${SITE.url}/echipamente#webpage`,

    url: `${SITE.url}/echipamente`,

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
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(pageSchema).replace(
            /</g,
            "\\u003c"
          ),
        }}
      />

      <EchipamenteClient />
    </>
  );
}
