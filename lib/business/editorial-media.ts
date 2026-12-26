import { randomUUID } from "node:crypto";
import { safeEditorialLink } from "@/sanity/editorial";
import { videoAddress, videoSlots, videoSource, type StoredVideo } from "@/sanity/video-source";
import type { EditorialImage } from "@/sanity/content-types";

type Fields = Record<string, unknown>;
type Link = { _key?: string; label: string; href: string };
export type PreparedMedia = {
  files: Map<string, string>;
  posters: Map<number, EditorialImage>;
};

function value(form: FormData, name: string) {
  return String(form.get(name) ?? "").replace(/\r\n/g, "\n").trim();
}

function linksPatch(form: FormData, existing: Link[] = []) {
  const keys = form.getAll("associatedKey").map(String);
  const labels = form.getAll("associatedLabel").map(String);
  const urls = form.getAll("associatedHref").map(String);
  if (labels.length !== keys.length || urls.length !== keys.length || keys.length > Math.max(100, existing.length)) throw Error("links");
  const seen = new Set<string>();
  const links = keys.map((key, index) => {
    const old = existing.find(item => item._key === key);
    if (key && (!old || seen.has(key))) throw Error("links");
    if (key) seen.add(key);
    const label = labels[index].trim(), href = urls[index].trim();
    if (old && label === old.label.trim() && href === old.href.trim()) return old;
    if (!label || label.length > 300 || href.length > 2048 || !safeEditorialLink(href)) throw Error("links");
    if (/^https?:/i.test(href)) {
      const url = URL.parse(href);
      if (!url || url.username || url.password) throw Error("links");
    }
    return { ...old, _type: "editorialLink", _key: key || randomUUID(), label, href };
  });
  return links.length === existing.length && links.every((link, index) => link === existing[index]) ? {} : { links };
}

function editVideo(form: FormData, index: number, old: StoredVideo | undefined, portfolio: boolean, prepared: PreparedMedia) {
  const prefix = index ? "video" + index : "video";
  if (form.has(prefix + "Remove")) return null;
  if (!form.has(prefix + "Url")) return old;
  const input = value(form, prefix + "Url");
  const original = videoAddress(old);
  const poster = prepared.posters.get(index);
  const title = value(form, prefix + "Title"), description = value(form, prefix + "Description");
  if (!input && !old && !poster && !title && !description) return;
  const changed = input !== original && input !== videoSource(original)?.address;
  const clip: StoredVideo = { _type: portfolio ? "portfolioVideo" : "editorialVideo", ...old };
  if (changed) {
    const source = videoSource(input);
    if (!source || input.length > 2048) throw Error("video");
    delete clip.embedUrl;
    delete clip.mp4Url;
    delete clip.file;
    delete clip.fileUrl;
    delete clip.verifiedAsset;
    delete clip.autoPoster;
    delete clip.ratio;
    const asset = prepared.files.get(input);
    if (asset) {
      clip.file = { _type: "file", asset: { _type: "reference", _ref: asset } };
      clip.verifiedAsset = asset;
    } else if (source.src) clip.mp4Url = source.src;
    else clip.embedUrl = source.address;
  }
  if (!old && !changed) throw Error("video");
  let dirty = changed;
  for (const [field, suffix, text, limit] of [["title", "Title", title, 300], ["description", "Description", description, 4000]] as const) {
    if (!form.has(prefix + suffix) || text === (old?.[field] ?? "").replace(/\r\n/g, "\n").trim()) continue;
    if (text.length > limit) throw Error("video");
    if (text) clip[field] = text;
    else delete clip[field];
    dirty = true;
  }
  if (poster) { clip.poster = poster; dirty = true; }
  else if (form.has(prefix + "RemovePoster")) { delete clip.poster; dirty = true; }
  return dirty ? clip : old;
}

export function mediaPatch(type: string, current: Fields | undefined, form: FormData, prepared: PreparedMedia) {
  const result: Fields = {};
  if (["news", "offer"].includes(type) && form.has("associatedLinks")) {
    Object.assign(result, linksPatch(form, current?.links as Link[] | undefined));
  }
  // Apply removals back to front so a following clip cannot move into another slot.
  const slots = videoSlots(type, current);
  for (let index = slots.length - 1; index >= 0; index--) {
    const slot = slots[index];
    const clip = editVideo(form, index, slot.video, type === "portfolio", prepared);
    if (clip === slot.video) continue;
    if (slot.field === "video") {
      result.video = clip;
      if (type === "partner" && current?.youtubeEmbed) result.youtubeEmbed = null;
    } else {
      const items = [...(result[slot.field] ?? current?.[slot.field] ?? []) as StoredVideo[]];
      if (slot.index < 0) {
        if (clip) items.push({ ...clip, _key: randomUUID() });
      } else if (clip) items[slot.index] = clip;
      else items.splice(slot.index, 1);
      result[slot.field] = items;
    }
  }
  return result;
}
