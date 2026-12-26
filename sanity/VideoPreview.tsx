"use client";

import { useState } from "react";
import { videoSource } from "./video-source";

export default function VideoPreview({ url, poster, title, actionClass }: {
  url: string; poster?: string; title?: string; actionClass?: string;
}) {
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const source = videoSource(url);
  if (!source) return null;
  const { address, vertical, embed, src, label } = source;
  const actionStyle = actionClass ? undefined : { padding: "10px", border: "1px solid currentColor", borderRadius: 4, cursor: "pointer" };
  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setMessage("Adresă copiată.");
    } catch {
      setMessage("Selectează și copiază adresa afișată mai sus.");
    }
  }
  return <div style={{ display: "grid", gap: 12, minWidth: 0 }}>
    <div style={{ fontSize: 14, lineHeight: 1.6 }}>
      <strong>{label}</strong>
      <div style={{ overflowWrap: "anywhere", userSelect: "all" }}>{address}</div>
    </div>
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
      <button type="button" className={actionClass} style={actionStyle} onClick={copy}>Copiază adresa</button>
      <a target="_blank" rel="noopener noreferrer" href={address} className={actionClass} style={actionStyle}>Deschide video ↗</a>
      {message && <span role="status">{message}</span>}
    </div>
    <div style={{ aspectRatio: vertical ? "9 / 16" : "16 / 9", width: "100%", maxWidth: vertical ? 240 : 720, background: "black", borderRadius: 10, overflow: "hidden" }}>
      {src ? <video src={src} controls playsInline preload="none" poster={poster} aria-label={title || "Previzualizare video"}
        style={{ width: "100%", height: "100%" }} onError={() => setFailed(true)} />
        : <iframe style={{ border: 0, width: "100%", height: "100%" }} src={embed} loading="lazy"
          title={title || "Previzualizare video"} allow="fullscreen; picture-in-picture; encrypted-media" allowFullScreen />}
    </div>
    {failed && <p role="alert">Videoclipul nu poate fi redat aici. Verifică adresa și formatul fișierului.</p>}
  </div>;
}
