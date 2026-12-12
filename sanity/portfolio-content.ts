import { createClient } from "@sanity/client";
import { cache } from "react";
import { apiVersion, dataset, projectId } from "./env";
import { editorialTag, slugPattern } from "./editorial";
import { legacyPortfolio } from "./portfolio-legacy";
import type { PortfolioProject } from "./portfolio-types";
import { serviceLinksProjection } from "./service-projection";
import { localEditorialEnabled, localEditorialQuery } from "./local-editorial";

const remote = projectId ? createClient({
  apiVersion, dataset, projectId, useCdn: false, perspective: "published",
  token: process.env.SANITY_API_READ_TOKEN,
}) : null;
const client = localEditorialEnabled || remote ? {
  fetch: <T>(query: string, params: Record<string, unknown>, options?: { cache?: RequestCache; next?: { tags: string[]; revalidate: number } }) =>
    localEditorialEnabled ? localEditorialQuery<T>(query, params) : remote!.fetch<T>(query, params, options),
} : null;
const filter = `_type == "portfolio" && !(_id in path("drafts.**")) && !(_id in path("versions.**"))
  && archived != true && defined(slug.current) && slug.current != "admin"`;
const media = `media[]{
  ...,_type == "editorialImage" => {"ratio":asset->metadata.dimensions.aspectRatio,"blur":asset->metadata.lqip},
  _type == "portfolioVideo" => {"fileUrl":select(file.asset._ref == verifiedAsset => file.asset->url)}
}`;
const projection = `...,"services":null,"slug": slug.current,"modifiedAt":_updatedAt,"equipmentRefIds":equipmentRefs[]._ref,${media},${serviceLinksProjection},
  body[]{...,_type == "portfolioVideo" => {"fileUrl":select(file.asset._ref == verifiedAsset => file.asset->url)}}`;
const options = process.env.VERCEL === "1"
  ? { next: { tags: [editorialTag], revalidate: 60 } }
  : { cache: "no-store" as const };

export const getPortfolio = cache(async () => client
  ? client.fetch<PortfolioProject[]>(`*[${filter}] | order(coalesce(featured,false) desc, coalesce(priority,0) desc, eventDate desc, slug.current asc) {
    _id,"slug":slug.current,title,description,eventDate,location,city,category,mainImage,${media},${serviceLinksProjection}
  }`, {}, options)
  : legacyPortfolio);

export const getPortfolioSitemapEntries = cache(async () => client
  ? client.fetch<Pick<PortfolioProject, "slug" | "modifiedAt">[]>(`*[${filter}]{"slug":slug.current,"modifiedAt":_updatedAt}`, {}, options)
  : legacyPortfolio);

export const getPortfolioProject = cache(async (slug: string) => {
  if (!slugPattern.test(slug) || slug === "admin") return null;
  return client
    ? client.fetch<PortfolioProject | null>(`*[${filter} && slug.current == $slug] | order(_id asc)[0]{${projection}}`, { slug }, options)
    : legacyPortfolio.find((project) => project.slug === slug) ?? null;
});
