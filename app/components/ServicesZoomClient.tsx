"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import PhotoLightbox from "./PhotoLightbox";

function ZoomCard(props: {
  src: string;
  alt: string;
  title?: string;
  desc?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className="group block w-full overflow-hidden rounded-2xl border border-white/10 bg-white/5 text-left"
      aria-label="Deschide imaginea"
    >
      <div className="relative aspect-[16/10] w-full">
        <Image
          src={props.src}
          alt={props.alt}
          fill
          sizes="(max-width: 768px) 100vw, 700px"
          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>

      {(props.title || props.desc) && (
        <div className="p-4">
          {props.title && <p className="text-zinc-200 font-medium">{props.title}</p>}
          {props.desc && (
            <p className="mt-1 text-sm text-zinc-300 leading-relaxed">{props.desc}</p>
          )}
          <p className="mt-2 text-xs text-zinc-500">Click pentru zoom</p>
        </div>
      )}
    </button>
  );
}

export default function ServicesZoomClient({ images }: { images: { src: string; alt: string; title?: string; desc?: string }[] }) {
  // SINGLE image lightbox (fără next/prev)
  const [open, setOpen] = useState(false);
  const [activeSrc, setActiveSrc] = useState<string>("");
  const [activeAlt, setActiveAlt] = useState<string>("");

  const openSingle = (src: string, alt: string) => {
    setActiveSrc(src);
    setActiveAlt(alt);
    setOpen(true);
  };

  if (!images.length) return null;

  return (
    <>
      <PhotoLightbox
        open={open}
        onClose={() => setOpen(false)}
        src={activeSrc}
        alt={activeAlt}
      />

      {/* GALERIE */}
      <section id="vizual" className="mx-auto max-w-6xl px-8 md:px-10 pb-16">
        <div className="flex items-end justify-between gap-6 flex-wrap">
          <div>
            <h2 className="text-2xl md:text-3xl font-medium">
              Exemple vizuale (click pentru zoom)
            </h2>
            <p className="mt-4 text-zinc-300 max-w-4xl leading-relaxed">
              Ca să înțeleagă oricine diferența: proiectare, calibrare, control DMX și
              content live.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href="/echipamente"
                className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-zinc-200 hover:bg-white/10 transition"
              >
                Vezi echipamentele
              </Link>
              <Link
                href="/portofoliu"
                className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-zinc-200 hover:bg-white/10 transition"
              >
                Vezi portofoliu
              </Link>
            </div>
          </div>

          <Link
            href="/cere-oferta"
            className="inline-flex items-center justify-center gap-2 rounded-md bg-amber-400 px-6 py-3 text-black font-medium hover:bg-amber-300 transition"
          >
            Cere ofertă
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {images.map((item, index) => (
            <ZoomCard
              key={index}
              src={item.src}
              alt={item.alt}
              title={item.title}
              desc={item.desc}
              onClick={() => openSingle(item.src, item.alt)}
            />
          ))}
        </div>
      </section>
    </>
  );
}
