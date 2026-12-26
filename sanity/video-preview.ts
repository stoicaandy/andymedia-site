import { unstable_cache } from "next/cache";
import { cache } from "react";
import { directVideo, videoProvider } from "./editorial";
import { defaultImage, imageUrl } from "./images";
import type { EditorialImage, EditorialVideo } from "./content-types";

type Provider = NonNullable<ReturnType<typeof videoProvider>>;
type ProviderPreview = {
  thumbnail?: { url: string; width?: number; height?: number };
  ratio?: number;
};

const youtubeSizes = ["maxresdefault", "hq720", "sddefault", "hqdefault", "mqdefault", "default"];

function aspectRatio(width: unknown, height: unknown) {
  if (typeof width === "number" && typeof height === "number" &&
      Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) return width / height;
}

const providerPreview = cache(unstable_cache(async (provider: Provider): Promise<ProviderPreview> => {
  const signal = AbortSignal.timeout(2000);
  try {
    if (provider.name === "youtube") {
      for (const size of youtubeSizes) {
        const url = `https://i.ytimg.com/vi/${provider.id}/${size}.jpg`;
        const response = await fetch(url, { method: "HEAD", signal, redirect: "error" });
        if (response.ok && response.headers.get("content-type")?.startsWith("image/")) {
          return { thumbnail: { url } };
        }
      }
      return {};
    }

    const url = new URL("https://vimeo.com/api/oembed.json");
    url.searchParams.set("url", provider.watch);
    url.searchParams.set("maxwidth", "1280");
    const response = await fetch(url, { signal, redirect: "error" });
    if (!response.ok) return {};
    const data = await response.json();
    const ratio = aspectRatio(data.width, data.height);
    if (typeof data.thumbnail_url !== "string") return { ratio };
    const thumbnail = new URL(data.thumbnail_url);
    if (thumbnail.protocol !== "https:" || thumbnail.hostname !== "i.vimeocdn.com" ||
        thumbnail.port || thumbnail.username || thumbnail.password || !thumbnail.pathname.startsWith("/video/")) return { ratio };
    const dimensions = aspectRatio(data.thumbnail_width, data.thumbnail_height)
      ? { width: data.thumbnail_width as number, height: data.thumbnail_height as number } : {};
    return { ratio, thumbnail: { url: thumbnail.href, ...dimensions } };
  } catch {
    return {};
  }
}, ["editorial-provider-preview"], { revalidate: 900 }));

export const resolveVideoPreview = cache(async (video: EditorialVideo, fallback?: EditorialImage) => {
  const src = directVideo(video.fileUrl) ?? directVideo(video.mp4Url);
  const provider = src ? undefined : videoProvider(video.embedUrl);
  if (!src && !provider) return;
  const poster = imageUrl(video.poster) ?? imageUrl(video.autoPoster);
  const remote = provider && (!poster || provider.name === "vimeo") ? await providerPreview(provider) : undefined;
  const thumbnail = poster ? { url: poster } : remote?.thumbnail;
  return {
    src,
    embed: provider?.embed,
    ratio: remote?.ratio ?? (src && video.ratio && Number.isFinite(video.ratio) && video.ratio > 0
      ? video.ratio
      : provider?.name === "youtube" && provider.vertical ? 9 / 16 : 16 / 9),
    thumbnail,
    poster: thumbnail?.url ?? imageUrl(fallback) ?? defaultImage,
  };
});
