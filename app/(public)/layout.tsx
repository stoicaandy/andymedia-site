
import type { Metadata, Viewport } from "next";
import "@/app/globals.css";

import SiteHeader from "@/app/components/SiteHeader";
import VideoBackground from "@/app/components/VideoBackground";
import SiteFooter from "@/app/components/SiteFooter";
import JsonLd from "@/app/components/JsonLd";

import { SITE, SITE_URL } from "@/app/data/site";
import { Analytics } from "@vercel/analytics/react";

const OG_IMAGE_PATH = "/og/schela-lumini-iasi.jpg";

const SEO_TITLE =
  "ANDYmedia – Sonorizare, lumini, ecrane LED și producție tehnică | Iași, România";

const SEO_DESCRIPTION =
  "ANDYmedia oferă sonorizare profesională, lumini de scenă, ecrane LED, scenotehnică, broadcast și producție tehnică pentru concerte, festivaluri, conferințe și evenimente corporate în Iași, Moldova și România.";

const OG_IMAGE_URL = new URL(
  OG_IMAGE_PATH,
  SITE_URL
).toString();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),

  title: {
    default: SEO_TITLE,
    template: `%s | ${SITE.brand}`,
  },

  description: SEO_DESCRIPTION,

  applicationName: SITE.brand,

  creator: "ANDYmedia",

  publisher: "ANDYmedia",

  category: "Producție tehnică pentru evenimente",

  // Canonical este configurat individual
  // pentru fiecare pagină.

  openGraph: {
    type: "website",

    siteName: SITE.brand,

    title: SEO_TITLE,

    description: SEO_DESCRIPTION,

    locale: "ro_RO",

    images: [
      {
        url: OG_IMAGE_URL,
        secureUrl: OG_IMAGE_URL,
        width: 1200,
        height: 630,
        alt: "ANDYmedia – sonorizare, lumini profesionale și producție tehnică pentru evenimente în Iași, România",
        type: "image/jpeg",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",

    title: SEO_TITLE,

    description: SEO_DESCRIPTION,

    images: [OG_IMAGE_URL],
  },

  other: {
    "og:image:secure_url": OG_IMAGE_URL,
    "og:image:type": "image/jpeg",
  },

  robots: {
    index: true,
    follow: true,

    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  userScalable: true,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ro">
      <body className="min-h-screen bg-black text-white">
        <JsonLd />
        <VideoBackground />
        <SiteHeader />
        {children}
        <SiteFooter />
        <Analytics />
      </body>
    </html>
  );
}
