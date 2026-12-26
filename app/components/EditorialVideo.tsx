"use client";

import Image from "next/image";
import { useState } from "react";

export default function EditorialVideo({ title, poster, src, embed, ratio, compact = false, fixedFrame = false }: {
  title: string;
  poster: string;
  src?: string;
  embed?: string;
  ratio: number;
  compact?: boolean;
  fixedFrame?: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  const [nativeRatio, setNativeRatio] = useState<number>();
  const embedUrl = !src && embed ? new URL(embed) : undefined;
  embedUrl?.searchParams.set("autoplay", "1");
  const aspect = nativeRatio ?? ratio;

  return <div
    className={`relative mx-auto w-full overflow-hidden bg-black ${fixedFrame ? "h-full" : ""} ${compact ? "z-10" : "rounded-xl border border-white/10"}`}
    style={fixedFrame ? undefined : { aspectRatio: aspect, maxWidth: aspect < 1 ? compact ? 240 : 360 : undefined }}
  >
    {playing ? (
      embedUrl ? <iframe
        className="absolute inset-0 h-full w-full"
        src={embedUrl.href}
        title={title}
        loading="lazy"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      /> : <video
        className="absolute inset-0 h-full w-full object-contain"
        src={src}
        poster={poster}
        aria-label={title}
        controls
        playsInline
        autoPlay
        preload="none"
        data-portfolio-video={fixedFrame ? "" : undefined}
        onPlay={fixedFrame ? ({ currentTarget }) => {
          for (const other of document.querySelectorAll<HTMLVideoElement>("video[data-portfolio-video]")) {
            if (other !== currentTarget && !other.paused) other.pause();
          }
        } : undefined}
        onLoadedMetadata={({ currentTarget: { videoWidth, videoHeight } }) => {
          if (videoWidth && videoHeight) setNativeRatio(videoWidth / videoHeight);
        }}
      />
    ) : <button
      type="button"
      className="absolute inset-0 grid w-full place-items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-brand"
      onClick={() => setPlaying(true)}
      aria-label={`Redă ${title}`}
    >
      <Image src={poster} alt="" fill
        sizes={aspect < 1 ? compact ? "240px" : "(max-width: 400px) 100vw, 360px" : compact
          ? "(max-width: 768px) 100vw, 50vw" : "(max-width: 768px) 100vw, 960px"}
        className="object-contain"
      />
      <span className="z-10 rounded-full border border-white/30 bg-black/70 px-5 py-3">▶ {compact ? "Play" : "Redă videoclipul"}</span>
    </button>}
  </div>;
}
