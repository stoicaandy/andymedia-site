import type { ArbitraryTypedObject, PortableTextBlock } from "@portabletext/types";
import type { EditorialType } from "./editorial";
import type { ServiceLink } from "./service-types";

export type EditorialImage = {
  _type?: string;
  _key?: string;
  asset?: { _ref: string };
  alt?: string;
  localUrl?: string;
  crop?: { top: number; bottom: number; left: number; right: number };
  hotspot?: { x: number; y: number; width: number; height: number };
};

export type EditorialVideo = {
  poster?: EditorialImage;
  autoPoster?: EditorialImage;
  ratio?: number;
  fileUrl?: string;
  mp4Url?: string;
  embedUrl?: string;
  title?: string;
  description?: string;
  uploadDate?: string;
};

export type EditorialEntry = {
  serviceLinks?: ServiceLink[];
  _id: string;
  _type: EditorialType;
  slug: string;
  title: string;
  description: string;
  body?: (PortableTextBlock | ArbitraryTypedObject)[];
  mainImage?: EditorialImage;
  gallery?: EditorialImage[];
  video?: EditorialVideo;
  previewVideo?: EditorialVideo;
  publishedAt?: string;
  modifiedAt?: string;
  showOnHome?: boolean;
  pinned?: boolean;
  priority?: number;
  seoTitle?: string;
  seoDescription?: string;
  ogImage?: EditorialImage;
  links?: { _key?: string; label: string; href: string }[];
  highlights?: string[];
  price?: number;
  previousPrice?: number;
  currency?: string;
  validFrom?: string;
  validUntil?: string;
  offerStatus?: "active" | "inactive" | "expired";
};

export function offerState(entry: Pick<EditorialEntry, "offerStatus" | "validFrom" | "validUntil">, now = Date.now()) {
  if (entry.offerStatus === "expired" || (entry.validUntil && Date.parse(entry.validUntil) <= now)) return "expired";
  if (entry.offerStatus === "inactive") return "inactive";
  if (entry.validFrom && Date.parse(entry.validFrom) > now) return "upcoming";
  return "active";
}
