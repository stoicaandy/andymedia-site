import { connection } from "next/server";
import { cache } from "react";
import { createClient } from "@sanity/client";
import { apiVersion, dataset, projectId } from "./env";
import { editorialTag } from "./editorial";
import { localEditorialPath, readLocalEditorial } from "@/lib/business/editorial-store";
import type { EditorialImage } from "./content-types";
import { SITE } from "@/app/data/site";
import { PARTNERS, type Partner } from "@/app/data/partners";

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
  return additionalContent<{ title: string; description: string; copy?:Record<string,string>; seoTitle?:string; seoDescription?:string; photo?: EditorialImage } | null>(
    '*[_type=="sitePage" && key==$key && archived!=true][0]{title,description,photo,copy,seoTitle,seoDescription}', { key },
  );
}

export async function getEditorPartners() {
  const result = await additionalContent<{managed:boolean; cards:(Partner & {source:string;archived?:boolean})[]}>(`{
    "managed": count(*[_type=="partner"]) > 0,
    "cards": *[_type=="partner"] | order(coalesce(priority,999),title){
    "source":_id,archived,"id":slug.current,"name":title,category,city,exclusive,preferred,since,collaborated,description,"image":coalesce(photo.asset->url,photo.localUrl,image,""),"imageAlt":photo.alt,"imageHotspot":photo.hotspot,tags,links,youtubeEmbed,priority,video{...,"fileUrl":select(!defined(verifiedAsset) || verifiedAsset == file.asset._ref => file.asset->url)}
  }}`);
  if(!result?.managed) return undefined;
  const cards=result.cards;
  const known=new Set(PARTNERS.map(p=>"partner-"+p.id));
  const merged=PARTNERS.flatMap(p=>{
    const edit=cards.find(c=>c.source==="partner-"+p.id);
    return edit ? edit.archived?[]:[edit] : [p];
  });
  return [...merged,...cards.filter(c=>!c.archived&&!known.has(c.source))];
}

export const publicContacts=cache(async()=>{
  const values=await additionalContent<Record<string,string>|null>(
    '*[_type=="sitePage" && key=="contact" && archived!=true][0]{phoneE164,phoneNational,email,facebook,instagram,tiktok,youtube}');
  const result:Record<string,string>={};
  for(const key of ["facebook","instagram","tiktok","youtube","phoneE164","phoneNational","email"] as const){
    const value=values?.[key];
    result[key]=typeof value==="string" && (["phoneE164","phoneNational","email"].includes(key)?!!value:!value||/^https:\/\//i.test(value))?value:SITE[key];
  }
  return result;
});
