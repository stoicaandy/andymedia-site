import { connection } from "next/server";
import { cache } from "react";
import { createClient } from "@sanity/client";
import { apiVersion, dataset, projectId } from "./env";
import { editorialTag } from "./editorial";
import { localEditorialPath, readLocalEditorial } from "@/lib/business/editorial-store";
import type { EditorialImage } from "./content-types";
import type { Partner } from "@/app/data/partners";

export const localEditorialEnabled = Boolean(localEditorialPath());
const published = cache(async () => {
  await connection();
  return (await readLocalEditorial()).filter(({ _id }) => !_id.startsWith("drafts.") && !_id.startsWith("versions."));
});

export async function localEditorialQuery<T>(query: string, params: Record<string, unknown> = {}, options?: unknown) {
  void options;
  const [{ parse, evaluate }, data] = await Promise.all([import("groq-js"), published()]);
  return (await (await evaluate(parse(query), { dataset: data, params })).get()) as T;
}

const publishedClient = projectId ? createClient({
  projectId, dataset, apiVersion, perspective: "published", useCdn: false, token: process.env.SANITY_API_READ_TOKEN,
}) : null;

async function additionalContent<T>(query: string, params: Record<string, unknown> = {}) {
  if (localEditorialEnabled) return localEditorialQuery<T>(query, params);
  return publishedClient?.fetch<T>(query, params, { next: { tags: [editorialTag], revalidate: 60 } });
}

export async function getEditorPage(key: string) {
  return additionalContent<{ title: string; description: string; photo?: EditorialImage } | null>(
    '*[_type=="sitePage" && key==$key && archived!=true][0]{title,description,photo}', { key },
  );
}

export async function getEditorPartners() {
  const result = await additionalContent<{managed:boolean; cards:Partner[]}>(`{
    "managed": count(*[_type=="partner"]) > 0,
    "cards": *[_type=="partner" && archived!=true] | order(coalesce(priority,999),title){
    "id":slug.current,"name":title,category,city,exclusive,since,collaborated,description,"image":coalesce(photo.asset->url,photo.localUrl,image,""),"imageAlt":photo.alt,"imageHotspot":photo.hotspot,tags,links,youtubeEmbed,priority
  }}`);
  return result?.managed ? result.cards : undefined;
}
