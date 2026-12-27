import Image from "next/image";
import type { EditorialEntry } from "@/sanity/content-types";
import { defaultImage, imageUrl } from "@/sanity/images";
import { newsCoverVideo, resolveEntryVideo } from "@/sanity/video-preview";
import EditorialVideo from "./EditorialVideo";

export default async function EditorialCardMedia({ entry }: { entry: EditorialEntry }) {
  const news = entry._type === "news";
  const video = news ? newsCoverVideo(entry) : entry.video ?? entry.previewVideo;
  const fallback = imageUrl(entry.mainImage) ? entry.mainImage : entry.ogImage;
  const preview = video && await resolveEntryVideo(entry, video);
  if (video && preview) {
    return <EditorialVideo key={preview.src ?? preview.embed} compact news={news} title={video.title || entry.title}
      coverAlt={news ? entry.mainImage?.alt : undefined}
      poster={preview.poster} src={preview.src} embed={preview.embed} ratio={preview.ratio} />;
  }

  return <div className="relative aspect-video w-full bg-black/30">
    <Image
      src={imageUrl(fallback) ?? defaultImage}
      alt={fallback?.alt ?? entry.title}
      fill
      className={entry._type === "news" ? "object-cover opacity-90 transition group-hover:opacity-100" : "object-contain"}
      sizes="(max-width: 768px) 100vw, 50vw"
    />
  </div>;
}
