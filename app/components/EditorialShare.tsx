"use client";

import { useState, useSyncExternalStore } from "react";

const button = "rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm hover:border-amber-300/50";
const subscribe = () => () => {};
const serverShareSupport = () => false;

export default function EditorialShare({ url, title }: { url: string; title: string }) {
  const [message, setMessage] = useState("");
  const [manualCopy, setManualCopy] = useState(false);
  const nativeShare = useSyncExternalStore(subscribe,
    () => typeof navigator.share === "function" && (navigator.canShare?.({ url, title }) ?? true),
    serverShareSupport,
  );

  async function share() {
    try {
      await navigator.share({ url, title });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) await copy();
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setManualCopy(false);
      setMessage("Link copiat.");
    } catch {
      setManualCopy(true);
      setMessage("Selectează și copiază adresa.");
    }
  }

  const encoded = encodeURIComponent(url);
  return <div aria-label="Distribuie pagina">
    <div className="flex flex-wrap gap-2">
      <a className={button} href={`https://www.facebook.com/sharer/sharer.php?u=${encoded}`} target="_blank" rel="noopener noreferrer">Facebook</a>
      <a className={button} href={`https://wa.me/?text=${encoded}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
      {nativeShare && <button className={button} type="button" onClick={share}>Distribuie</button>}
      <button className={button} type="button" onClick={copy}>Copiază linkul</button>
    </div>
    {manualCopy && <input className="mt-2 w-full rounded border border-white/20 p-2" aria-label="Adresa paginii" readOnly value={url} onFocus={(event) => event.target.select()} />}
    <p className="mt-2 text-sm text-zinc-300" role="status">{message}</p>
  </div>;
}
