import { createClient } from "@sanity/client";
import { cache } from "react";
import { legacyServices } from "@/app/data/services";
import { apiVersion, dataset, projectId } from "./env";
import { editorialTag, slugPattern } from "./editorial";
import { publicDocument } from "./service-projection";
import type { ServiceDocument } from "./service-types";

const client = projectId ? createClient({
  apiVersion, dataset, projectId, useCdn: false, perspective: "published",
  token: process.env.SANITY_API_READ_TOKEN,
}) : null;
const filter = `_type == "service" && ${publicDocument} && defined(slug.current) && !(slug.current in ["admin","vizual"])`;
const relatedFilter = `${publicDocument} && defined(slug.current) && ^._id in serviceRefs[]._ref`;
const mediaUrl = '"fileUrl": select(!defined(verifiedAsset) || verifiedAsset == file.asset._ref => file.asset->url)';
const cacheOptions = { next: { tags: [editorialTag], revalidate: 60 } };
const localOptions = process.env.VERCEL === "1" ? cacheOptions : { cache: "no-store" as const };

export const getServices = cache(async () => (
  !client ? legacyServices :
    await client.fetch<ServiceDocument[]>(`*[${filter}] | order(coalesce(order,1000), slug.current){
      ..., "id": _id, "anchor": slug.current, "modifiedAt": _updatedAt,
      video{..., ${mediaUrl}}, body[]{..., _type == "editorialVideo" => {${mediaUrl}}},
      "projects": *[_type == "portfolio" && ${relatedFilter}] | order(coalesce(featured,false) desc, eventDate desc){
        "slug":slug.current,title
      },
      "offers": *[_type == "offer" && ${relatedFilter}] | order(coalesce(pinned,false) desc, coalesce(priority,0) desc){
        "slug":slug.current,title,offerStatus,validFrom,validUntil
      }
    }`, {}, localOptions)
).filter(({ anchor }) => slugPattern.test(anchor)));

export const getServicesModifiedAt = cache(async () => client?.fetch<string | null>(
  `*[${filter}] | order(_updatedAt desc)[0]._updatedAt`, {}, cacheOptions,
));

export const getServiceCatalogIndex = cache(async () => client
  ? client.fetch<Pick<ServiceDocument, "anchor" | "title" | "description" | "seoTitle" | "seoDescription" | "ogImage" | "image">[]>(
    `*[${filter}] | order(coalesce(order,1000), slug.current){
      "anchor":slug.current,title,description,seoTitle,seoDescription,ogImage,image
    }`, {}, cacheOptions,
  )
  : legacyServices);
