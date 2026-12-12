import type { Metadata } from "next";
import Link from "next/link";
import ServicesZoomClient from "@/app/components/ServicesZoomClient";
import ServiceSection from "@/app/components/ServiceSection";
import { connection } from "next/server";
import { getServices } from "@/sanity/service-content";
import { imageUrl } from "@/sanity/images";

import { SITE } from "@/app/data/site";
import { legacyServices, servicesTitle, servicesDescription } from "@/app/data/services";
import { getServicesEquipment } from "@/sanity/equipment-content";

const SEO_TITLE = servicesTitle;
const SEO_DESCRIPTION = servicesDescription;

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

export default async function Page({ searchParams }: { searchParams: Promise<{ previzualizare?: string }> }) {
  await connection();
  const preview = process.env.VERCEL !== "1" && (await searchParams).previzualizare === "1";
  const services = preview ? legacyServices : await getServices();
  const equipment = await getServicesEquipment(services);
  const split = services.findIndex((service) => service.layout !== "technical");
  const technical = split < 0 ? services : services.slice(0, split);
  const remaining = split < 0 ? [] : services.slice(split);
  const gallery = services.flatMap((service) => (service.gallery ?? []).flatMap((image) => {
    const src = imageUrl(image);
    return src ? [{ src, alt: image.alt || service.title, title: image.title, desc: image.caption }] : [];
  }));
  const structured = {
    "@context": "https://schema.org",
    "@graph": services.map((service) => {
      const url = canonicalUrl + "#" + service.anchor;
      const photo = imageUrl(service.ogImage, 1200, true) ?? imageUrl(service.image, 1200, true);
      return {
        "@type": "Service", "@id": url, url, name: service.title,
        alternateName: service.seoTitle, serviceType: service.title,
        description: service.seoDescription || service.description,
        image: photo ? new URL(photo, SITE.url).href : undefined,
        provider: { "@id": SITE.url + "/#organization" },
        areaServed: [
          { "@type": "City", name: "Iași" },
          { "@type": "Place", name: "Regiunea Moldova, România" },
          { "@type": "Country", name: "România" },
        ],
      };
    }),
  };
  return (
    <main className="relative min-h-screen text-white">
      {services.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }} />}
      <div className="relative z-10 pt-20 md:pt-24">
        {/* INTRO */}
        <section className="mx-auto max-w-6xl px-8 md:px-10 py-14 md:py-16">
          <h1 className="text-3xl md:text-5xl font-medium leading-tight">
            Sonorizare și producție tehnică pentru evenimente în Iași și România
            <span className="text-brand">.</span>
          </h1>

          <p className="mt-6 text-zinc-300 max-w-4xl leading-relaxed">
            ANDYmedia – Event Pro Rentals oferă servicii profesionale pentru concerte, festivaluri, conferințe, evenimente corporate și private:{" "}
            <strong>sonorizare</strong>, <strong>conferințe</strong>,{" "}
            <strong>concerte / spectacole</strong>, <strong>lumini</strong>,{" "}
            <strong>ecrane LED</strong>, <strong>scenă modulară</strong>, <strong>structuri Truss</strong>, <strong>DJ</strong>,
            operatori tehnici, transport, montaj, consultanță și{" "}
            <strong>booking artistic</strong>.
          </p>

          <p className="mt-4 text-zinc-300 max-w-4xl leading-relaxed">
            Activitatea tehnică este coordonată de{" "}
            <a
              href={SITE.professionalUrl}
              className="font-semibold text-brand hover:text-brand transition"
            >
              Andy Stoica
            </a>
            {" "}(Andi Stoica), cunoscut și ca <strong>ANDYmusic</strong>,
            sunetist și inginer de sunet din Iași, activ în România.
            Poți închiria echipamente separat sau solicita producție tehnică adaptată
            evenimentului, cu <strong>sunet calibrat</strong>,
            <strong> lumini programate</strong> și <strong>vizualuri sincronizate</strong>.
          </p>

          {/* QUICK NAV */}
          <div className="mt-10 flex flex-wrap gap-2">
            {services.map(({ anchor, navLabel, title }) => (
              <a
                key={anchor}
                href={`#${anchor}`}
                className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-zinc-200 hover:bg-white/10 transition"
              >
                {navLabel || title}
              </a>
            ))}
          </div>

          {/* CTA */}
          <div className="mt-10 flex flex-col sm:flex-row gap-3">
            <Link
              href="/cere-oferta"
              className="inline-flex items-center justify-center gap-2 rounded-md brand-primary px-6 py-3 text-black font-medium hover:bg-brand transition"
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

        {!services.length && <p className="mx-auto max-w-6xl px-8 pb-8 text-sm text-zinc-400 md:px-10">Momentan nu sunt servicii publicate în catalog.</p>}
        {technical.length > 0 && <section className="mx-auto max-w-6xl space-y-10 px-8 pb-14 md:px-10">
          {technical.map((service) => <ServiceSection key={service.id} service={service} equipment={equipment.get(service.anchor) ?? []} />)}
        </section>}
        <ServicesZoomClient images={gallery} />

        <section className="mx-auto max-w-6xl space-y-10 px-8 pb-16 md:px-10">
          {remaining.map((service) => <ServiceSection key={service.id} service={service} equipment={equipment.get(service.anchor) ?? []} />)}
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
                className="inline-flex items-center justify-center gap-2 rounded-md brand-primary px-6 py-3 text-black font-medium hover:bg-brand transition"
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
