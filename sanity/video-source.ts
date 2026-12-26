import { SITE_URL } from "@/app/data/site";
import { directVideo, videoProvider } from "./editorial";
import type { EditorialVideo } from "./content-types";
import { dataset, projectId } from "./env";

export type StoredVideo = EditorialVideo & {
  _key?: string;
  _type?: string;
  file?: { _type?: string; asset?: { _type?: string; _ref?: string } };
  verifiedAsset?: string;
};

export function fileAddress(ref?: string) {
  const match = ref?.match(/^file-([A-Za-z0-9]+)-mp4$/);
  return match && projectId ? `https://cdn.sanity.io/files/${projectId}/${dataset}/${match[1]}.mp4` : undefined;
}

export function videoAddress(video?: StoredVideo) {
  return fileAddress(video?.file?.asset?._ref) || video?.fileUrl || video?.mp4Url || video?.embedUrl || "";
}

export function videoSource(value: string) {
  const src = directVideo(value);
  if (src) {
    const url = new URL(src, SITE_URL);
    const local = url.origin === SITE_URL;
    const label = local ? "MP4 local · ANDYmedia" : url.hostname === "cdn.sanity.io" ? "Fișier MP4 · Sanity" : "MP4 extern";
    return { label, address: url.href, src, embed: undefined, vertical: false };
  }
  const provider = videoProvider(value);
  if (provider) return {
    label: provider.name === "vimeo" ? "Vimeo" : provider.vertical ? "YouTube Shorts" : "YouTube",
    address: value, src: undefined, embed: provider.embed, vertical: provider.name === "youtube" && provider.vertical,
  };
}

export function partnerVideo(legacy?: string): StoredVideo | undefined {
  if (!legacy) return;
  return { _type: "editorialVideo", embedUrl: /^[\w-]{11}$/.test(legacy) ? "https://youtu.be/" + legacy : legacy };
}

// The revision check makes these positions stable between rendering and submission.
// Compute them again on the server instead of accepting arbitrary Sanity paths.
export function videoSlots(type: string, doc?: Record<string, unknown>) {
  const slots: { label: string; field: "media" | "body" | "video"; index: number; video?: StoredVideo }[] = [];
  if (!["news", "offer", "equipment", "service", "portfolio", "partner"].includes(type)) return slots;
  const portfolio = type === "portfolio";
  if (!portfolio) slots.push({
    label: "Video principal", field: "video", index: -1,
    video: doc?.video as StoredVideo | undefined ?? (type === "partner" ? partnerVideo(doc?.youtubeEmbed as string) : undefined),
  });
  for (const field of ["media", "body"] as const) {
    const items = doc?.[field];
    if (!Array.isArray(items) || (field === "media" && !portfolio)) continue;
    items.forEach((video, index) => {
      if (video?._type === (portfolio ? "portfolioVideo" : "editorialVideo")) {
        slots.push({ label: (field === "media" ? "Galerie" : "Conținut") + " · poziția " + (index + 1), field, index, video });
      }
    });
  }
  if (portfolio) slots.push({ label: "Adaugă video în galerie", field: "media", index: -1 });
  return slots;
}
