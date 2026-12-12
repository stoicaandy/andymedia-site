import { createClient } from "@sanity/client";
import { cache } from "react";
import { legacyServices } from "@/app/data/services";
import { apiVersion, dataset, projectId } from "./env";
import { editorialTag, slugPattern } from "./editorial";
import { publicDocument } from "./service-projection";
import type { RelatedContent, ServiceDocument } from "./service-types";
import { localEditorialEnabled, localEditorialQuery } from "./local-editorial";

const remote = projectId ? createClient({
  apiVersion, dataset, projectId, useCdn: false, perspective: "published",
  token: process.env.SANITY_API_READ_TOKEN,
}) : null;
const client = localEditorialEnabled || remote ? {
  fetch: <T>(query: string, params: Record<string, unknown>, options?: { cache?: RequestCache; next?: { tags: string[]; revalidate: number } }) =>
    localEditorialEnabled ? localEditorialQuery<T>(query, params) : remote!.fetch<T>(query, params, options),
} : null;
const filter = `_type == "service" && ${publicDocument} && defined(slug.current) && !(slug.current in ["admin","vizual"])`;
const relatedFilter = `${publicDocument} && defined(slug.current) && defined(serviceRefs[0])`;
const mediaUrl = '"fileUrl": select(!defined(verifiedAsset) || verifiedAsset == file.asset._ref => file.asset->url)';
const cacheOptions = { next: { tags: [editorialTag], revalidate: 60 } };
const localOptions = process.env.VERCEL === "1" ? cacheOptions : { cache: "no-store" as const };

type RelatedService = RelatedContent & { serviceIds?: string[] };

export const getServices = cache(async () => {
  if (!client) return legacyServices.filter(({ anchor }) => slugPattern.test(anchor));
  const [services,projects,offers] = await Promise.all([
    client.fetch<ServiceDocument[]>(`*[${filter}] | order(coalesce(order,1000), slug.current){
      ..., "id": _id, "anchor": slug.current, "modifiedAt": _updatedAt,
      video{..., ${mediaUrl}}, body[]{..., _type == "editorialVideo" => {${mediaUrl}}}
    }`, {}, localOptions),
    client.fetch<RelatedService[]>(`*[_type == "portfolio" && ${relatedFilter}] | order(coalesce(featured,false) desc, eventDate desc){
      "slug":slug.current,title,"serviceIds":serviceRefs[]._ref
    }`,{},localOptions),
    client.fetch<RelatedService[]>(`*[_type == "offer" && ${relatedFilter}] | order(coalesce(pinned,false) desc, coalesce(priority,0) desc){
      "slug":slug.current,title,offerStatus,validFrom,validUntil,"serviceIds":serviceRefs[]._ref
    }`,{},localOptions),
  ]);
  const index = (items: RelatedService[]) => {
    const groups = new Map<string, RelatedContent[]>();
    for (const {serviceIds,...item} of items) {
      for (const id of new Set(serviceIds)) {
        const group = groups.get(id) ?? [];
        group.push(item);
        groups.set(id,group);
      }
    }
    return groups;
  };
  const projectIndex=index(projects);
  const offerIndex=index(offers);
  return services.filter(({anchor})=>slugPattern.test(anchor)).map(service=>({
    ...service,projects:projectIndex.get(service.id)??[],offers:offerIndex.get(service.id)??[],
  }));
});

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
