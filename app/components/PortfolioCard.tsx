"use client";

import Image from "next/image";
import Link from "next/link";
import type { PortfolioCardData } from "@/sanity/portfolio-present";
import EditorialVideo from "./EditorialVideo";
import ServiceLinks from "./ServiceLinks";

type Props = {
  item: PortfolioCardData;
  priority?: boolean;
  onOpenGallery: (images: { src: string; alt?: string }[], startIndex: number) => void;
};

export default function PortfolioCard({ item, priority = false, onOpenGallery }: Props) {
  const { photos, video } = item;
  const thumbnails = photos.slice(1, photos.length > 7 ? 6 : 7);
  const remaining = photos.length - 1 - thumbnails.length;

  return (
    <article className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 md:p-5 backdrop-blur-sm">
      {(video || item.cover) && <div className="overflow-hidden rounded-2xl border border-white/10 bg-black">
        <div className="relative aspect-video w-full">
          {video ? <EditorialVideo title={item.title} {...video} compact fixedFrame /> : item.cover && (
            <Image src={item.cover} alt={item.coverAlt} fill className="object-cover"
              sizes="(max-width: 768px) 100vw, 520px" loading={priority ? "eager" : "lazy"} />
          )}
          <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-black/50 via-black/10 to-transparent opacity-90" />
          <div className="pointer-events-none absolute inset-0 z-10 flex items-end justify-between p-4">
            <div className="text-xs uppercase tracking-[0.22em] text-white/80">{item.category}</div>
            <div className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs text-white/85">
              {video ? "VIDEO" : "FOTO"}{photos.length > 0 && ` • ${photos.length} foto`}
            </div>
          </div>
        </div>
      </div>}

      {thumbnails.length > 0 && <div className="mt-3 grid grid-cols-6 gap-2">
        {thumbnails.map((photo, index) => <button key={photo.key} type="button" onClick={() => onOpenGallery(photos, index + 1)}
          className="relative aspect-[3/2] overflow-hidden rounded-xl border border-white/10 bg-black" aria-label={photo.alt || "Deschide poza"}>
          <Image src={photo.thumbnail} alt="" fill sizes="100px" className="object-cover opacity-95"
            placeholder={photo.blur ? "blur" : "empty"} blurDataURL={photo.blur} />
        </button>)}
        {remaining > 0 && <button type="button" onClick={() => onOpenGallery(photos, thumbnails.length + 1)}
          className="relative aspect-[3/2] overflow-hidden rounded-xl border border-white/10 bg-white/10 hover:bg-white/15"
          aria-label={`Încă ${remaining} poze`}>
          <span className="absolute inset-0 grid place-items-center font-medium text-white">+{remaining}</span>
        </button>}
      </div>}

      <div className="mt-4">
        <h3 className="text-lg font-medium text-white md:text-xl">
          <Link href={`/portofoliu/${item.slug}`} className="hover:text-amber-300">{item.title}</Link>{" "}
          <span className="text-amber-300">.</span>
        </h3>
        <div className="mt-2 flex flex-wrap gap-2 text-xs text-white/70">
          {[item.location, item.date].filter(Boolean).map((text) => <span key={text} className="rounded-full border border-white/10 bg-white/5 px-3 py-1">{text}</span>)}
        </div>
        <p className="mt-3 text-sm leading-relaxed text-zinc-300 md:text-base">{item.summary}</p>
        <ServiceLinks variant="portfolio" services={item.serviceLinks} className="mt-4" />
        {!item.serviceLinks?.length && !!item.technicalServices?.length && <div className="mt-4">
          <p className="text-sm font-medium text-white">Detalii din fișa tehnică</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-white/80">
            {item.technicalServices.map((service, index) => <li key={index}>{service}</li>)}
          </ul>
        </div>}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {photos.length > 0 && <button type="button" onClick={() => onOpenGallery(photos, 0)}
            className="rounded-md border border-white/10 bg-white/5 px-4 py-2 text-sm text-white/85 transition hover:bg-white/10">
            Vezi poze (zoom)
          </button>}
          <Link href="/cere-oferta" className="rounded-md bg-amber-400 px-4 py-2 text-sm font-medium text-black transition hover:bg-amber-300">
            Cere ofertă
          </Link>
        </div>
      </div>
    </article>
  );
}
