
export type PortfolioMediaAuto = {
  folder: string;
  photosCount: number;

  hasVideo?: boolean;
  poster?: boolean;

  videoUrl?: string;
  youtubeId?: string;
};

export type PortfolioItem = {
  slug: string;
  title: string;
  location: string;
  date: string;
  category: string;
  summary: string;
  services: string[];
  tags: string[];
  media: PortfolioMediaAuto;
};

export const portfolioItems: PortfolioItem[] = [
  {
    slug: "portf1-eveniment-x",

    title: "Balul Vieții – Andra Măruță & SoundCheck Band",

    location: "Iași",

    date: "2025-09",

    category: "Corporate",

    summary:
      "Producție tehnică pentru Balul Vieții din Iași, cu participarea artistei Andra Măruță și SoundCheck Band. ANDYmedia a asigurat sistemul profesional de sonorizare PA, luminile de scenă și ecranele LED. Montaj eficient, coordonare tehnică și control pe întreaga durată a evenimentului.",

    services: [
      "Sonorizare profesională – sistem PA",
      "Lumini de scenă",
      "Ecrane LED",
    ],

    tags: [
      "Andra Măruță",
      "SoundCheck Band",
      "Balul Vieții",
      "Sonorizare Iași",
      "Producție tehnică",
      "Evenimente corporate",
    ],

    media: {
      folder: "portf1",
      photosCount: 3,
      hasVideo: true,
      poster: false,
    },
  },

  {
    slug: "portf2-eveniment-x",

    title: "Concert de Crăciun – Pepe, Viorica Macovei și Fuego",

    location: "Ion Neculce",

    date: "2024-12",

    category: "Producție",

    summary:
      "Concert de Crăciun organizat în comuna Ion Neculce, județul Iași, cu participarea artiștilor Pepe, Viorica Macovei și Fuego. ANDYmedia a asigurat producția tehnică, sistemul de sonorizare PA, luminile de scenă, ecranele LED, scena și regia tehnică. Un proiect realizat doi ani consecutiv, bazat pe continuitate și încredere.",

    services: [
      "Sonorizare profesională – sistem PA",
      "Lumini de scenă",
      "Ecrane LED",
      "Scenotehnică",
      "Regie tehnică",
    ],

    tags: [
      "Pepe",
      "Viorica Macovei",
      "Fuego",
      "Concert de Crăciun",
      "Ion Neculce",
      "Sonorizare concerte",
      "Producție tehnică",
    ],

    media: {
      folder: "portf2",
      photosCount: 5,
      hasVideo: true,
      poster: false,

      videoUrl:
        "https://www.andymusic.ro/scena-iasi.mp4",
    },
  },

  {
    slug: "portf3-eveniment-x",

    title: "Balul absolvirii UMF Iași – SoundCheck Band",

    location: "Iași",

    date: "2019-07",

    category: "Producție",

    summary:
      "Producție tehnică pentru balul absolvirii Universității de Medicină și Farmacie din Iași, cu participarea SoundCheck Band. ANDYmedia a asigurat sistemul de sonorizare PA, luminile de scenă și ecranele LED, adaptate unui eveniment universitar cu program artistic live.",

    services: [
      "Sonorizare profesională – sistem PA",
      "Lumini de scenă",
      "Ecrane LED",
    ],

    tags: [
      "UMF Iași",
      "SoundCheck Band",
      "Balul absolvirii",
      "Evenimente universitare",
      "Sonorizare Iași",
      "Trupe live",
      "Ecrane LED",
    ],

    media: {
      folder: "portf3",
      photosCount: 5,
      hasVideo: true,
      poster: false,
    },
  },

  {
    slug: "portf4-eveniment-x",

    title: "Gala K1 Iași – Producție tehnică pentru competiție sportivă",

    location: "Iași",

    date: "2025-07",

    category: "Producție",

    summary:
      "Producție tehnică pentru Gala K1 din Iași, realizată în colaborare cu partenerii Sincroline. ANDYmedia a asigurat regia de sunet, sistemul profesional de sonorizare PA, ecranele LED și luminile de scenă, integrate în desfășurarea competiției sportive.",

    services: [
      "Regie de sunet",
      "Sonorizare profesională – sistem PA",
      "Ecrane LED",
      "Lumini de scenă",
    ],

    tags: [
      "Gala K1",
      "K1 Iași",
      "Sincroline",
      "Evenimente sportive",
      "Regie de sunet",
      "Sonorizare Iași",
      "Producție tehnică",
    ],

    media: {
      folder: "portf4",
      photosCount: 5,
      hasVideo: true,

      videoUrl:
        "https://www.andymusic.ro/gala-k1-iasi.mp4",

      poster: false,
    },
  },
];
