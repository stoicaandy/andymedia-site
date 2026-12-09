import { portfolioItems } from "../app/data/portfolio";
import type { PortfolioProject, PortfolioPhoto } from "./portfolio-types";

// Only names explicitly credited in the original descriptions.
const artists = [
  ["Andra Măruță", "SoundCheck Band"], ["Pepe", "Viorica Macovei", "Fuego"], ["SoundCheck Band"], [],
];

export const legacyPortfolio: PortfolioProject[] = portfolioItems.map((item, index) => {
  const folder = `/portofoliu/${item.media.folder}`;
  const photos: PortfolioPhoto[] = Array.from({ length: item.media.photosCount }, (_, i) => ({
    _type: "editorialImage", _key: `photo-${i + 1}`, localUrl: `${folder}/${i + 1}.jpg`,
    alt: `${item.title}, fotografie de la eveniment`,
  }));
  return {
    _id: `legacy-portfolio-${item.media.folder}`,
    slug: item.slug, title: item.title, description: item.summary, city: item.location,
    category: item.category, eventDate: item.date, artists: artists[index],
    collaborators: item.media.folder === "portf4" ? ["Sincroline"] : [],
    services: item.services, tags: item.tags, priority: portfolioItems.length - index,
    media: [
      ...photos,
      ...(item.media.hasVideo ? [{
        _type: "portfolioVideo" as const, _key: "video-1",
        mp4Url: item.media.videoUrl ?? `${folder}/video.mp4`,
        ...(item.media.youtubeId ? { embedUrl: `https://youtu.be/${item.media.youtubeId}`, mp4Url: undefined } : {}),
      }] : []),
    ],
  };
});
