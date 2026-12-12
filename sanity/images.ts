import { createImageUrlBuilder } from "@sanity/image-url";
import { dataset, projectId } from "./env";
import type { EditorialImage } from "./content-types";

const builder = projectId ? createImageUrlBuilder({ projectId, dataset }) :
  process.env.NODE_ENV === "development" && process.env.ANDYMEDIA_SNAPSHOT_IMAGES === "1"
    ? createImageUrlBuilder({ projectId: "h1hfty3l", dataset: "production" }) : null;
export const defaultImage = "/og/schela-lumini-iasi.jpg";

export function imageUrl(image?: EditorialImage, width = 1280, share = false) {
  if (image?.asset && builder) {
    const url = builder.image({ asset: image.asset, crop: image.crop, hotspot: image.hotspot }).width(width);
    return share ? url.height(630).fit("crop").format("jpg").url() : url.fit("max").auto("format").url();
  }
  return image?.localUrl;
}
