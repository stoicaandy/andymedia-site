"use client";

import Image from "next/image";
import { useState } from "react";

// The element mounts on Play. Start buffered MP4s without waiting for canplaythrough.
function playNewsVideo(video: HTMLVideoElement | null) {
  if (!video) return;
  video.play().catch(() => {
    // Native controls remain available if the browser blocks or interrupts playback.
  });
}

export default function EditorialVideo({
  title, poster, coverAlt, src, embed, ratio, compact = false, fixedFrame = false, news = false,
}: {
  title: string;
  poster: string;
  coverAlt?: string;
  src?: string;
  embed?: string;
  ratio: number;
  compact?: boolean;
  fixedFrame?: boolean;
  news?: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  const [nativeRatio, setNativeRatio] = useState<number>();
  // Mount the player and request playback only after the visitor presses Play.
  const embedUrl = playing && !src && embed ? new URL(embed) : undefined;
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
        ref={news ? playNewsVideo : undefined}
        autoPlay={!news}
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
      className={`absolute inset-0 grid w-full place-items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-brand ${news ? "group/play cursor-pointer" : ""}`}
      onClick={() => setPlaying(true)}
      aria-label={`Redă ${title}`}
    >
      <Image src={poster} alt={coverAlt ?? ""} fill
        loading={coverAlt !== undefined && !compact ? "eager" : "lazy"}
        sizes={aspect < 1 ? compact ? "240px" : "(max-width: 400px) 100vw, 360px" : compact
          ? "(max-width: 768px) 100vw, 50vw" : "(max-width: 768px) 100vw, 960px"}
        className="object-contain"
      />
      {news ? (
        <span aria-hidden="true" className={`pointer-events-none z-10 grid size-14 place-items-center rounded-full border border-brand/80 bg-black/65 text-white transition-colors group-hover/play:bg-black/80 ${compact ? "" : "md:size-18"}`}>
          <svg viewBox="0 0 24 24" fill="currentColor" className="size-1/2">
            <path d="M7 4.7a1 1 0 0 1 1.52-.85l12 7.3a1 1 0 0 1 0 1.7l-12 7.3A1 1 0 0 1 7 19.3Z" />
          </svg>
        </span>
      ) : <span className="z-10 rounded-full border border-white/30 bg-black/70 px-5 py-3">▶ {compact ? "Play" : "Redă videoclipul"}</span>}
    </button>}
  </div>;
}
