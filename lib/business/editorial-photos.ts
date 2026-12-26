import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import sharp from "sharp";
import { localEditorialPath, readLocalEditorial, stagedEditorialClient } from "./editorial-store";

const route = "/echipamente/foto/";
const filename = /^(?:[a-z0-9-]{1,90}-)?[a-f0-9]{64}\.webp$/;

export async function saveEditorialPhoto(file: File, slug: string, alt: string, x: number, y: number) {
  const fixture = localEditorialPath();
  const client = fixture ? null : stagedEditorialClient();
  if ((!fixture && !client) || file.size > 2_500_000 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
    !alt || alt.length>200 || ![x,y].every(point => Number.isFinite(point) && point>=0 && point<=1)) throw new Error("photo");
  const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 35_000_000 });
  const metadata = await image.metadata();
  if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format)) throw new Error("photo");
  const data = await image.rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
  const hotspot = { _type:"sanity.imageHotspot", x, y, width:0.1, height:0.1 };
  if (client) {
    const asset = await client.assets.upload("image",data,{ filename: slug+".webp",contentType:"image/webp" });
    return { _type:"editorialImage", asset:{_type:"reference",_ref:asset._id}, alt, hotspot };
  }
  const name = `${slug.slice(0,90)}-${createHash("sha256").update(data).digest("hex")}.webp`;
  const directory = join(dirname(fixture!), "equipment-images");
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, name), data, { mode: 0o600 });
  return { _type:"editorialImage", localUrl:route+name, alt, hotspot };
}

function containsUrl(value: unknown, url: string): boolean {
  if (value === url) return true;
  return !!value && typeof value === "object" && Object.values(value).some(child => containsUrl(child,url));
}

export async function readPublishedEquipmentPhoto(name: string) {
  const fixture = localEditorialPath();
  if (!fixture || !filename.test(name)) return null;
  const url = route+name;
  const published = (await readLocalEditorial()).some(doc => !doc.archived && !/^(drafts|versions)\./.test(doc._id) &&
    (doc.legacyImageUrl === url && !doc.hideLegacyImage ||
      [doc.photo,doc.mainImage,doc.gallery,doc.video,doc.media,doc.body,typeof doc.image === "object" && doc.image].some(value=>containsUrl(value,url))));
  return published ? readFile(join(dirname(fixture), "equipment-images", name)).catch(() => null) : null;
}

export async function readEditorPhoto(name: string) {
  const fixture = localEditorialPath();
  if (!fixture || !filename.test(name)) return null;
  return readFile(join(dirname(fixture), "equipment-images", name)).catch(() => null);
}
