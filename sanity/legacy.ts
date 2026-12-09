import { NEWS } from "@/app/data/news";
import { offers } from "@/app/data/offers";
import type { EditorialEntry } from "./content-types";

export const legacyEntries: EditorialEntry[] = [
  ...NEWS.map((news): EditorialEntry => {
    const mainImage = { localUrl: news.ogImage, alt: "Montaj scenotehnic ANDYmedia" };
    return {
      _id: `legacy-news-${news.slug}`,
      _type: "news",
      slug: news.slug,
      title: "Din 2016 în lumea evenimentelor artistice",
      description: news.description,
      publishedAt: `${news.date}T00:00:00+03:00`,
      mainImage,
      ogImage: mainImage,
      video: { mp4Url: news.src, poster: mainImage },
      showOnHome: true,
      seoTitle: "Din 2016 în industria de evenimente",
      links: news.actions.map(({ label, href }, index) => ({ _key: `legacy-link-${index}`, label, href })),
    };
  }),
  ...offers.map((offer, index): EditorialEntry => ({
    _id: `legacy-offer-${offer.id}`,
    _type: "offer",
    slug: offer.id,
    title: offer.title,
    description: offer.description.trim(),
    highlights: offer.bullets,
    offerStatus: "active",
    mainImage: { localUrl: offer.image, alt: offer.title },
    showOnHome: true,
    priority: offers.length - index,
  })),
];
