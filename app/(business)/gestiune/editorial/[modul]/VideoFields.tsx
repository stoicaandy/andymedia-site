"use client";

import { useEffect, useRef, useState } from "react";
import VideoPreview from "@/sanity/VideoPreview";
import { videoSource } from "@/sanity/video-source";
import { safeEditorialLink } from "@/sanity/editorial";
import { Check, field, Label, Notes, secondary, TextField } from "../../ui";

type Asset = { id: string; name: string; url: string };
type Clip = {
  label: string; address: string; title?: string; description?: string;
  poster?: string; customPoster: boolean; existing: boolean;
};

function ClipEditor({ clip, index, assets }: { clip: Clip; index: number; assets: Asset[] }) {
  const prefix = index ? "video" + index : "video";
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(clip.address);
  const [remove, setRemove] = useState(false);
  const [preview, setPreview] = useState("");
  const address = url.trim();
  const valid = videoSource(address);
  const selected = assets.find(item => item.url === address);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  return <div className="grid min-w-0 gap-3 border-t border-white/10 pt-4">
    <h3 className="font-medium text-zinc-100">{clip.label}</h3>
    <fieldset className="grid min-w-0 gap-3 disabled:opacity-50" disabled={remove}>
      <Label title="Adresa videoclipului">
        <input ref={input} name={prefix + "Url"} className={field} type="text" inputMode="url" autoCapitalize="none" spellCheck={false}
          maxLength={2048} value={url} placeholder="https://… sau /noutati/video.mp4" required={clip.existing}
          onChange={event => {
            const next = event.target.value;
            event.target.setCustomValidity(next.trim() && !videoSource(next.trim()) ? "Verifică adresa videoclipului." : "");
            setUrl(next);
          }} />
      </Label>
      {assets.length > 0 && <Label title="MP4 din biblioteca Sanity">
        <select className={field} value={selected?.url ?? ""} onChange={e => { input.current?.setCustomValidity(""); setUrl(e.target.value); }}>
          <option value="">Alege un fișier existent</option>
          {assets.map(asset => <option key={asset.id} value={asset.url}>{asset.name}</option>)}
        </select>
      </Label>}
      {selected && address !== clip.address && <input type="hidden" name={prefix + "Asset"} value={address} />}
      {address && !valid && <p role="alert" className="text-sm text-brand">Folosește YouTube, Shorts, Vimeo sau un MP4 prin HTTPS ori o cale locală.</p>}
      {valid && <VideoPreview key={address} url={address} title={clip.title} actionClass={secondary}
        poster={preview || (clip.customPoster || address === clip.address ? clip.poster : undefined)} />}
      <details open={!!clip.title || !!clip.description || clip.customPoster}>
        <summary className="cursor-pointer text-sm text-brand">Poster personalizat, titlu și descriere</summary>
        <div className="mt-3 grid min-w-0 gap-3">
          <TextField name={prefix + "Title"} title="Titlu video" max={300} value={clip.title} />
          <Notes name={prefix + "Description"} title="Descriere video" max={4000} value={clip.description} />
          <Label title="Poster personalizat · JPEG, PNG sau WebP, max. 2,5 MB">
            <input className={field} type="file" accept="image/jpeg,image/png,image/webp" name={prefix + "Poster"}
              onChange={event => {
                const file = event.target.files?.[0];
                event.target.setCustomValidity(file && file.size > 2_500_000 ? "Alege o imagine de până la 2,5 MB." : "");
                setPreview(file ? URL.createObjectURL(file) : "");
              }} />
          </Label>
          {(preview || clip.customPoster && clip.poster) && <div role="img" aria-label="Poster personalizat"
            className="aspect-video max-w-64 rounded-lg bg-black bg-contain bg-center bg-no-repeat"
            style={{ backgroundImage: "url(" + JSON.stringify(preview || clip.poster) + ")" }} />}
          {clip.customPoster && !preview && <Check name={prefix + "RemovePoster"} title="Elimină doar posterul personalizat" />}
        </div>
      </details>
    </fieldset>
    {clip.existing && <label className="flex min-h-11 items-center gap-3 text-sm">
      <input type="checkbox" name={prefix + "Remove"} className="size-4 accent-brand" checked={remove}
        onChange={e => setRemove(e.target.checked)} />
      Elimină videoclipul din această fișă la salvare
    </label>}
  </div>;
}

export default function VideoFields({ clips, assets }: { clips: Clip[]; assets: Asset[] }) {
  return <section className="grid min-w-0 gap-4 rounded-xl border border-brand/40 bg-black/30 p-4">
    <h2 className="text-lg font-medium text-brand">Video și sursă media</h2>
    <p className="text-sm leading-6 text-zinc-300">YouTube, Shorts, Vimeo, MP4 extern, local sau din Sanity.
      Schimbarea sursei păstrează posterul personalizat, titlul și descrierea.</p>
    {clips.map((clip, index) => <ClipEditor key={index} clip={clip} index={index} assets={assets} />)}
  </section>;
}

type Link = { _key?: string; label: string; href: string };
export function AssociatedLinks({ initial }: { initial: Link[] }) {
  const [links, setLinks] = useState(() => initial.map((item, index) => ({ ...item, id: "saved-" + index })));
  return <section className="grid min-w-0 gap-4 rounded-xl border border-white/15 p-4">
    <h2 className="text-lg font-medium">Linkuri asociate</h2>
    <p className="text-sm text-zinc-300">Aceste linkuri apar separat în pagină. Playerul folosește adresa din secțiunea video.</p>
    <input type="hidden" name="associatedLinks" value="1" />
    {links.map((link, index) => <div key={link.id} className="grid min-w-0 gap-3 border-t border-white/10 pt-4">
      <input type="hidden" name="associatedKey" value={link._key ?? ""} />
      <TextField name="associatedLabel" title={"Etichetă " + (index + 1)} value={link.label} max={300} required />
      <Label title={"Adresă link " + (index + 1)}>
        <input name="associatedHref" className={field} defaultValue={link.href} maxLength={2048} required
          onChange={e => e.target.setCustomValidity(safeEditorialLink(e.target.value.trim()) ? "" : "Introdu un URL, /cale, mailto: sau tel:")} />
      </Label>
      <button type="button" className={secondary + " justify-self-start"} onClick={() => setLinks(links.filter(item => item.id !== link.id))}>Elimină linkul</button>
    </div>)}
    <button type="button" className={secondary + " justify-self-start"}
      onClick={() => setLinks([...links, { id: crypto.randomUUID(), label: "", href: "" }])}>+ Adaugă link</button>
  </section>;
}
