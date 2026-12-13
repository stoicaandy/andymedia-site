import {publicContacts} from "@/sanity/local-editorial";

import { SITE } from "@/app/data/site";
import { getServiceCatalogIndex } from "@/sanity/service-content";
import { imageUrl } from "@/sanity/images";
import { slugPattern } from "@/sanity/editorial";

type JsonLdProps = {
  id?: string;
};

const companyUrl = SITE.url.replace(/\/+$/, "");
const companyId = `${companyUrl}/#organization`;
const websiteId = `${companyUrl}/#website`;

const personUrl = "https://andystoica.ro/";
const personId = `${personUrl}#person`;

const description =
  "ANDYmedia – Event Pro Rentals oferă servicii profesionale de sonorizare, lumini de scenă, ecrane LED, scenotehnică, broadcast și producție tehnică pentru concerte, festivaluri, conferințe, evenimente corporate și spectacole în Iași, Moldova și România.";

const serviceArea = [
  {
    "@type": "City",
    name: "Iași",
  },
  {
    "@type": "AdministrativeArea",
    name: "Județul Iași",
  },
  {
    "@type": "Place",
    name: "Regiunea Moldova, România",
  },
  {
    "@type": "Country",
    name: "România",
  },
];

export default async function JsonLd({
  id = "localbusiness-jsonld",
}: JsonLdProps) {
  const contact=await publicContacts();
  const services = (await getServiceCatalogIndex()).filter(({ anchor }) => slugPattern.test(anchor));
  const data = {
    "@context": "https://schema.org",

    "@graph": [
      {
        "@type": "LocalBusiness",

        "@id": companyId,

        name: SITE.brand,

        alternateName: "ANDYmedia – Event Pro Rentals",

        url: `${companyUrl}/`,

        description,

        telephone: contact.phoneE164,

        priceRange: SITE.priceRange,

        areaServed: serviceArea,

        image: `${companyUrl}/og/schela-lumini-iasi.jpg`,

        sameAs: [
          contact.facebook,
          contact.instagram,
          contact.tiktok,
          contact.youtube,
        ].filter(Boolean),

        contactPoint: {
          "@type": "ContactPoint",

          telephone: contact.phoneE164,

          contactType: "customer service",

          areaServed: "RO",

          availableLanguage: "Romanian",

          url: `${companyUrl}/cere-oferta`,
        },

        member: {
          "@id": personId,
        },

        knowsAbout: [
          "Sonorizare profesională",
          "Inginerie audio",
          "Mixaj live",
          "Acustică",
          "Sisteme PA",
          "Lumini de scenă",
          "Ecrane LED",
          "Producție tehnică",
          "Scenotehnică",
          "Broadcast",
          "Booking artiști",
          "Live Sound Engineering",
          "Front of House Mixing",
          "Audio System Engineering",
          "Event Production",
        ],

        ...(services.length ? { hasOfferCatalog: {
          "@type": "OfferCatalog",

          name: "Servicii profesionale ANDYmedia",

          itemListElement: services.map((service) => ({
            "@type": "Offer",

            itemOffered: {
              "@type": "Service",

              "@id": `${companyUrl}/servicii#${service.anchor}`,
              name: service.title,
              alternateName: service.seoTitle,

              serviceType: service.title,

              description: service.seoDescription || service.description,

              url: `${companyUrl}/servicii#${service.anchor}`,
              image: [imageUrl(service.ogImage, 1200, true) ?? imageUrl(service.image, 1200, true)]
                .filter((src): src is string => !!src).map((src) => new URL(src, companyUrl).href),

              provider: {
                "@id": companyId,
              },

              areaServed: serviceArea,
            },
          })),
        } } : {}),
      },

      {
        "@type": "Person",

        "@id": personId,

        name: "Andy Stoica",

        url: personUrl,

        jobTitle:
          "Sunetist, inginer de sunet, FOH & System Engineer",

        description:
          "Inginer de sunet și sunetist din Iași, activ în România, specializat în mixaj live, sisteme de sonorizare, acustică și tehnologie audio.",

        worksFor: {
          "@id": companyId,
        },

        workLocation: {
          "@type": "City",

          name: "Iași",

          containedInPlace: {
            "@type": "Country",
            name: "România",
          },
        },
      },

      {
        "@type": "WebSite",

        "@id": websiteId,

        url: `${companyUrl}/`,

        name: SITE.brand,

        alternateName: "ANDYmedia Event Pro Rentals",

        description,

        inLanguage: "ro-RO",

        publisher: {
          "@id": companyId,
        },
      },
    ],
  };

  return (
    <script
      id={id}
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(
          /</g,
          "\\u003c"
        ),
      }}
    />
  );
}
