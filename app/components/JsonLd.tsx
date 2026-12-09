
import { SITE } from "@/app/data/site";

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

const services = [
  {
    name: "Sonorizare profesională",
    description:
      "Sonorizare pentru concerte, festivaluri, spectacole, conferințe și evenimente corporate.",
    path: "/servicii",
  },
  {
    name: "Inginerie de sunet și mixaj live",
    description:
      "Servicii de sunetist, FOH Sound Engineer, mixaj live și configurare a sistemelor profesionale de sonorizare.",
    path: "/servicii",
  },
  {
    name: "Lumini profesionale de scenă",
    description:
      "Sisteme de iluminat pentru concerte, spectacole și evenimente.",
    path: "/servicii",
  },
  {
    name: "Închiriere ecrane LED",
    description:
      "Ecrane video LED pentru concerte, festivaluri, conferințe și evenimente corporate.",
    path: "/servicii",
  },
  {
    name: "Scenotehnică",
    description:
      "Infrastructură tehnică pentru scenă și producția de evenimente.",
    path: "/servicii",
  },
  {
    name: "Producție tehnică pentru evenimente",
    description:
      "Soluții integrate de sunet, lumini, video și infrastructură tehnică pentru evenimente.",
    path: "/servicii",
  },
  {
    name: "Broadcast și producție video",
    description:
      "Soluții tehnice audio-video pentru transmisii și evenimente.",
    path: "/servicii",
  },
  {
    name: "Închiriere echipamente profesionale",
    description:
      "Echipamente audio, lumini, video și sisteme tehnice pentru evenimente.",
    path: "/echipamente",
  },
  {
    name: "Booking artiști",
    description:
      "Booking artiști, formații live și colaborări artistice pentru evenimente.",
    path: "/booking",
  },
];

export default function JsonLd({
  id = "localbusiness-jsonld",
}: JsonLdProps) {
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

        telephone: SITE.phoneE164,

        priceRange: SITE.priceRange,

        areaServed: serviceArea,

        image: `${companyUrl}/og/schela-lumini-iasi.jpg`,

        sameAs: [
          SITE.facebook,
          SITE.instagram,
          SITE.tiktok,
          SITE.youtube,
        ].filter(Boolean),

        contactPoint: {
          "@type": "ContactPoint",

          telephone: SITE.phoneE164,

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

        hasOfferCatalog: {
          "@type": "OfferCatalog",

          name: "Servicii profesionale ANDYmedia",

          itemListElement: services.map((service) => ({
            "@type": "Offer",

            itemOffered: {
              "@type": "Service",

              name: service.name,

              serviceType: service.name,

              description: service.description,

              url: `${companyUrl}${service.path}`,

              provider: {
                "@id": companyId,
              },

              areaServed: serviceArea,
            },
          })),
        },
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
