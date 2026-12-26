import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createClient } from "@sanity/client";
import type { PortableTextBlock } from "@portabletext/types";
import { connection } from "next/server";
import { cache } from "react";
import { GEAR_IMAGE_DIR, GEAR_IMAGE_EXTS } from "@/app/data/gear-images";
import { GEAR_TABLE, type GearRow } from "@/app/data/gear-table";
import type { EditorialImage, EditorialVideo } from "./content-types";
import { directVideo, editorialTag, slugPattern, videoEmbed } from "./editorial";
import { apiVersion, dataset, projectId } from "./env";
import { imageUrl } from "./images";
import { publicDocument, serviceLinksProjection } from "./service-projection";
import type { ServiceLink } from "./service-types";

type Photo = { key: string; src: string; zoomSrc: string; alt: string; srcSet?: string };
export type EquipmentRow = GearRow & {
  category?: string;
  manufacturer?: string;
  model?: string;
  detailSlug?: string;
  photos: Photo[];
  serviceLinks?: ServiceLink[];
};

type EquipmentDocument = {
  _id: string;
  inventoryNumber: number;
  title: string;
  slug: string;
  modifiedAt: string;
  description: string;
  notes?: string;
  stockQuantity?: number;
  stockUnit?: string;
  manufacturer?: string;
  model?: string;
  category?: string;
  gallery?: (EditorialImage & { assetUrl?: string })[];
  legacyImageUrl?: string;
  body?: PortableTextBlock[];
  specifications?: { _key: string; label: string; value: string }[];
  technicalSheetUrl?: string;
  video?: EditorialVideo;
  serviceLinks?: ServiceLink[];
  hasServiceSelection?: boolean;
};

const imageFields = '_key,alt,localUrl,asset{_ref},"assetUrl":asset->url,crop{top,bottom,left,right},hotspot{x,y,width,height}';
const equipmentFilter = `_type == "equipment" && ${publicDocument} && defined(inventoryNumber) && defined(title)`;
const equipmentOrder = "order(coalesce(order,inventoryNumber),inventoryNumber,_id)";
const query = `*[${equipmentFilter}] | ${equipmentOrder} {
  _id, inventoryNumber, title, "slug": slug.current, "modifiedAt": _updatedAt, description, notes,
  manufacturer, model, "category": category->title, "hasServiceSelection": defined(serviceRefs),
  "stockQuantity": select(showStock == true => stockQuantity),
  "stockUnit": select(showStock == true => stockUnit),
  "legacyImageUrl": select(hideLegacyImage != true => legacyImageUrl), gallery[]{${imageFields}},
  body[_type == "block"]{_key,_type,style,listItem,level,children[]{_key,_type,text,marks},markDefs[]{_key,_type,href}},
  specifications[]{_key,label,value},
  "technicalSheetUrl": select(technicalSheet.asset->mimeType == "application/pdf" => technicalSheet.asset->url),
  video{title,description,ratio,mp4Url,embedUrl,poster{${imageFields}},autoPoster{${imageFields}},
    "fileUrl": select(!defined(verifiedAsset) || verifiedAsset == file.asset._ref => file.asset->url)},
  ${serviceLinksProjection}
}`;

const client = projectId ? createClient({ apiVersion, dataset, projectId, useCdn: false, perspective: "published" }) : null;
const stockUnits: Record<string, string> = { piece: "Buc", "square-metre": "mp", "linear-metre": "m" };

function localPhoto(nr: number, title: string, url?: string): Photo[] {
  const allowed = GEAR_IMAGE_EXTS.some((extension) => url === `${GEAR_IMAGE_DIR}/${nr}.${extension}`) ||
    (isEquipmentPreview() && /^\/echipamente\/foto\/[a-f0-9]{64}\.webp$/.test(url ?? ""));
  return allowed && url
    ? [{ key: "original", src: url, zoomSrc: url, alt: `${title} – echipament profesional ANDYmedia, Iași` }]
    : [];
}

function projectRow(document: EquipmentDocument): EquipmentRow {
  const nr = document.inventoryNumber;
  const photos = (document.gallery ?? []).flatMap((image, index) => {
    if (isEquipmentPreview() && image.assetUrl && /^\/gear\/\d+\.(jpg|jpeg|png|webp)$/.test(image.assetUrl)) {
      return [{ key: image._key ?? String(index), src: image.assetUrl, zoomSrc: image.assetUrl, alt: image.alt || document.title }];
    }
    const src = imageUrl(image, 900);
    if (!src) return [];
    const srcSet = [480, 900, 1440].map((width) => `${imageUrl(image, width)} ${width}w`).join(", ");
    return [{ key: image._key ?? String(index), src, srcSet, zoomSrc: imageUrl(image, 2000) ?? src, alt: image.alt || document.title }];
  });
  const detail = directVideo(document.video?.fileUrl) || directVideo(document.video?.mp4Url) ||
    videoEmbed(document.video?.embedUrl) || document.specifications?.some(({ label, value }) => label?.trim() && value?.trim()) ||
    document.body?.some((block) => block.children?.some((child) => "text" in child && typeof child.text === "string" && child.text.trim()));
  return {
    nr, name: document.title, description: document.description, notes: document.notes,
    model: document.model, manufacturer: document.manufacturer, category: document.category,
    detailSlug: detail && document.slug !== "admin" && document.slug?.length <= 96 && slugPattern.test(document.slug) ? document.slug : undefined,
    stock: document.stockQuantity == null ? "" : `${document.stockQuantity} ${stockUnits[document.stockUnit ?? ""] ?? ""}`.trim(),
    photos: photos.length ? photos : localPhoto(nr, document.title, document.legacyImageUrl),
    serviceLinks: document.serviceLinks,
  };
}

export function isEquipmentPreview() {
  return process.env.NODE_ENV === "development" && Boolean(process.env.EQUIPMENT_CATALOG_FILE);
}

const mixedCatalog=process.env.VERCEL_ENV==="production" && projectId==="h1hfty3l" && dataset==="production" && process.env.EQUIPMENT_CATALOG_SOURCE!=="sanity";
const getEquipmentDocuments = cache(async (): Promise<EquipmentDocument[] | null> => {
  if (isEquipmentPreview()) {
    await connection();
    const { evaluate, parse } = await import("groq-js");
    const raw = await readFile(resolve(process.env.EQUIPMENT_CATALOG_FILE!), "utf8");
    const fixture: unknown = JSON.parse(raw.replace(/^\uFEFF/, ""));
    if (!Array.isArray(fixture)) throw new Error("Fișierul local de catalog trebuie să conțină o listă de documente Sanity.");
    const published = fixture.filter((document) => typeof document?._id === "string" &&
      !document._id.startsWith("drafts.") && !document._id.startsWith("versions."));
    return (await evaluate(parse(query), { dataset: published })).get();
  }
  if (!mixedCatalog && process.env.EQUIPMENT_CATALOG_SOURCE !== "sanity") return null;
  if (!client) throw new Error("Catalogul Sanity necesită configurarea proiectului editorial.");
  const records = await client.fetch<EquipmentDocument[]>(query, {}, { next: { tags: [editorialTag], revalidate: 60 } });
  if(!mixedCatalog) return records;
  const ids = await client.fetch<string[]>('*[_type=="equipment"]._id', {}, { next: { tags: [editorialTag], revalidate: 60 } });
  if (!GEAR_TABLE.every(row=>ids.includes("equipment-legacy-"+row.nr))) return null;
  return records;
});

export const getEquipmentCatalog = cache(async () => {
  const documents = await getEquipmentDocuments();
  if (documents) return { managed: !mixedCatalog || documents.some(doc=>doc.inventoryNumber>51), rows: documents.map(projectRow) };

  const files = new Set(await readdir(resolve("public", `.${GEAR_IMAGE_DIR}`)));
  return {
    managed: false,
    rows: GEAR_TABLE.map((row): EquipmentRow => {
      const file = GEAR_IMAGE_EXTS.map((extension) => `${row.nr}.${extension}`).find((name) => files.has(name));
      return { ...row, photos: localPhoto(row.nr, row.name, file ? `${GEAR_IMAGE_DIR}/${file}` : undefined) };
    }),
  };
});

export const getEquipmentDetail = cache(async (slug: string) => {
  const document = (await getEquipmentDocuments())?.find((item) => item.slug === slug);
  if (!document) return null;
  const row = projectRow(document);
  return row.detailSlug ? { document, row } : null;
});

export async function getPortfolioEquipment(ids?: string[]) {
  if (!ids?.length) return [];
  const wanted = new Set(ids);
  return ((await getEquipmentDocuments()) ?? []).filter(({ _id }) => wanted.has(_id)).map(projectRow);
}

export async function getServicesEquipment(services: { anchor: string; equipmentNumbers?: number[] }[]) {
  const documents = await getEquipmentDocuments();
  const rows = documents?.map(document => ({ document, row: projectRow(document) }));
  return new Map<string, (GearRow & { detailSlug?: string })[]>(services.map(({ anchor, equipmentNumbers = [] }) => [
    anchor,
    rows ? rows.filter(({ document }) => document.serviceLinks?.some(service => service.anchor === anchor) ||
      (!document.hasServiceSelection && equipmentNumbers.includes(document.inventoryNumber))).map(({ row }) => row)
      : GEAR_TABLE.filter(({ nr }) => equipmentNumbers.includes(nr)),
  ]));
}

export async function getEquipmentSitemap() {
  if (isEquipmentPreview()) return { lastModified: undefined, entries: [] };
  const documents = await getEquipmentDocuments() ?? [];
  const lastModified = documents.map(({ modifiedAt }) => modifiedAt).filter(Boolean).sort().at(-1);
  const entries = documents.flatMap((document) => {
    const slug = projectRow(document).detailSlug;
    return slug ? [{ slug, lastModified: document.modifiedAt }] : [];
  });
  return { lastModified, entries };
}
