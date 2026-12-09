"use client";

import Image from "next/image";
import { useState } from "react";
import type { portfolioPhoto, portfolioVideoPreview } from "@/sanity/portfolio-present";
import EditorialVideo from "./EditorialVideo";
import PhotoLightbox from "./PhotoLightbox";

type Photo = { kind: "photo" } & ReturnType<typeof portfolioPhoto>;
type Video = { kind: "video"; key: string; title: string } & NonNullable<Awaited<ReturnType<typeof portfolioVideoPreview>>>;
export type PortfolioGalleryItem = Photo | Video;

export default function PortfolioGallery({ items }: { items: PortfolioGalleryItem[] }) {
  const [selected, setSelected] = useState<number>();
  const photos = items.filter((item): item is Photo => item.kind === "photo");
  return <>
    <div className="grid items-start gap-5 md:grid-cols-2">
      {items.map((item) => item.kind === "video"
        ? <EditorialVideo key={item.key} title={item.title} poster={item.poster} src={item.src} embed={item.embed} ratio={item.ratio} />
        : <button key={item.key} type="button" className="relative w-full overflow-hidden rounded-xl border border-white/10 bg-black/50"
          style={{ aspectRatio: item.ratio || 4 / 3 }}
          aria-label={`Mărește fotografia: ${item.alt}`}
          onClick={() => setSelected(photos.findIndex((photo) => photo.key === item.key))}>
          <Image src={item.src} alt={item.alt} fill sizes="(max-width: 768px) 100vw, 500px"
            className="object-contain" placeholder={item.blur ? "blur" : "empty"} blurDataURL={item.blur} />
        </button>)}
    </div>
    <PhotoLightbox open={selected !== undefined} onClose={() => setSelected(undefined)} images={photos} startIndex={selected ?? 0} />
  </>;
}
