
import type { MetadataRoute } from "next";
import { SITE_URL } from "@/app/data/site";
import { getEntries } from "@/sanity/content";
import { editorialPath } from "@/sanity/editorial";
import { getPortfolioSitemapEntries } from "@/sanity/portfolio-content";
import { portfolioPath } from "@/sanity/portfolio-types";
import { getServicesModifiedAt } from "@/sanity/service-content";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const routes = [
    "/",
    "/servicii",
    "/portofoliu",
    "/parteneri",
    "/echipamente",
    "/cere-oferta",
    "/despre-noi",
    "/noutati",
    "/oferte",
    "/booking",
  ];

  const [news, offers, portfolio, servicesModifiedAt] = await Promise.all([
    getEntries("news"), getEntries("offer"), getPortfolioSitemapEntries(), getServicesModifiedAt(),
  ]);
  return [
    ...routes.map((path) => ({
      url: `${SITE_URL}${path}`,
      ...(path === "/servicii" && servicesModifiedAt ? { lastModified: servicesModifiedAt } : {}),
    })),
    ...[...news, ...offers].map((entry) => ({
      url: `${SITE_URL}${editorialPath(entry._type, entry.slug)}`,
      lastModified: entry.modifiedAt,
    })),
    ...portfolio.map((entry) => ({ url: `${SITE_URL}${portfolioPath}/${entry.slug}`, lastModified: entry.modifiedAt })),
  ];
}
