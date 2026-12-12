import { cache } from "react";
import { createClient } from "@sanity/client";
import { apiVersion, dataset, projectId } from "./env";
import { editorialTag, slugPattern, type EditorialType } from "./editorial";
import { legacyEntries } from "./legacy";
import type { EditorialEntry } from "./content-types";
import { serviceLinksProjection } from "./service-projection";
import { localEditorialEnabled, localEditorialQuery } from "./local-editorial";

const remote = projectId && process.env.SANITY_USE_LEGACY_CONTENT !== "1" ? createClient({
  apiVersion, dataset, projectId, useCdn: false, perspective: "published",
  token: process.env.SANITY_API_READ_TOKEN,
}) : null;
const client = localEditorialEnabled || remote ? {
  fetch: <T>(query: string, params: Record<string, unknown>, options?: { cache?: RequestCache; next?: { tags: string[]; revalidate: number } }) =>
    localEditorialEnabled ? localEditorialQuery<T>(query, params) : remote!.fetch<T>(query, params, options),
} : null;

const publicFilter = `_type in ["news", "offer"] && !(_id in path("drafts.**"))
  && !(_id in path("versions.**")) && archived != true
  && defined(slug.current) && slug.current != "admin"`;

const videoAsset = '"fileUrl": select(!defined(verifiedAsset) || verifiedAsset == file.asset._ref => file.asset->url)';
const summary = `_id, _type, "slug": slug.current, title, description, mainImage, ogImage,
  publishedAt, "modifiedAt": _updatedAt, showOnHome, pinned, priority,
  highlights, price, previousPrice, currency, validFrom, validUntil, offerStatus,
  video{..., ${videoAsset}},
  "previewVideo": body[_type == "editorialVideo"][0]{..., ${videoAsset}}`;

const options = { next: { tags: [editorialTag], revalidate: 60 } };

function sorted(entries: EditorialEntry[]) {
  return entries.filter((entry) => slugPattern.test(entry.slug)).sort((a, b) =>
    Number(!!b.pinned) - Number(!!a.pinned) ||
    (b.priority ?? 0) - (a.priority ?? 0) ||
    (Date.parse(b.publishedAt || "") || 0) - (Date.parse(a.publishedAt || "") || 0) ||
    a.slug.localeCompare(b.slug),
  );
}

export const getEntries = cache(async (type: EditorialType) => sorted(
  client ? await client.fetch<EditorialEntry[]>(
    `*[${publicFilter} && _type == $type]{${summary}}`, { type }, options,
  ) : legacyEntries.filter((entry) => entry._type === type),
));

export const getEntry = cache(async (type: EditorialType, slug: string) => {
  if (!slugPattern.test(slug) || slug === "admin") return null;
  if (!client) return legacyEntries.find((entry) => entry._type === type && entry.slug === slug) ?? null;
  return client.fetch<EditorialEntry | null>(
    `*[${publicFilter} && _type == $type && slug.current == $slug] | order(_id asc)[0]{
      ${summary}, seoTitle, seoDescription, gallery, links, ${serviceLinksProjection},
      body[]{..., _type == "editorialVideo" => {${videoAsset}}}
    }`, { type, slug }, options,
  );
});
