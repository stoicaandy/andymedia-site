import { imageUrl } from "./images";
import { resolveVideoPreview } from "./video-preview";
import type { PortfolioPhoto, PortfolioProject, PortfolioVideo } from "./portfolio-types";

export function projectPhotos(project: PortfolioProject) {
  return (project.media ?? []).filter((item): item is PortfolioPhoto => item._type === "editorialImage" && !!imageUrl(item));
}

export function projectCover(project: PortfolioProject) {
  return imageUrl(project.mainImage) ? project.mainImage : projectPhotos(project)[0];
}

export function projectLocation(project: PortfolioProject) {
  return [project.location, project.city].filter(Boolean).join(", ");
}

export function portfolioVideoPreview(video: PortfolioVideo, project: PortfolioProject) {
  return resolveVideoPreview(video, projectCover(project));
}

export function portfolioPhoto(photo: PortfolioPhoto) {
  return {
    key: photo._key,
    src: imageUrl(photo, 1800)!,
    thumbnail: imageUrl(photo, 360)!,
    alt: photo.alt ?? "",
    blur: photo.blur,
    ratio: photo.ratio,
  };
}

export async function portfolioCard(project: PortfolioProject) {
  const clip = project.media?.find((item): item is PortfolioVideo => item._type === "portfolioVideo");
  const cover = projectCover(project);
  return {
    slug: project.slug,
    title: project.title,
    summary: project.description,
    date: project.eventDate,
    location: projectLocation(project),
    category: project.category,
    serviceLinks: project.serviceLinks,
    technicalServices: project.services,
    cover: imageUrl(cover),
    coverAlt: cover?.alt ?? project.title,
    photos: projectPhotos(project).map(portfolioPhoto),
    video: clip ? await portfolioVideoPreview(clip, project) : undefined,
  };
}

export type PortfolioCardData = Awaited<ReturnType<typeof portfolioCard>>;
