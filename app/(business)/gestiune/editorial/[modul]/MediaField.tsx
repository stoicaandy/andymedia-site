"use client";
import { useEffect, useRef, useState } from "react";
import { preparePhoto } from "@/sanity/media-upload";
import { Check, field, Label, secondary } from "../../ui";

export default function MediaField({ source, alt, hotspot }: { source?:string; alt?:string; hotspot?:{x?:number;y?:number} }) {
  const input = useRef<HTMLInputElement>(null);
  const sequence = useRef(0);
  const [picked,setPicked] = useState<File>();
  const [preview,setPreview] = useState("");
  const [state,setState] = useState("");
  const [x,setX] = useState(Math.round((hotspot?.x??.5)*100));
  const [y,setY] = useState(Math.round((hotspot?.y??.5)*100));
  useEffect(()=>()=>{ if (preview) URL.revokeObjectURL(preview); },[preview]);
  async function pick(file?:File) {
    if (!file || !input.current) return;
    const request = ++sequence.current;
    const control = input.current;
    control.setCustomValidity("Așteaptă pregătirea imaginii.");
    setState("Se pregătește fotografia…");
    try {
      if (file.size>20_000_000) throw Error();
      const ready=await preparePhoto(file);
      if (request!==sequence.current) return;
      if (ready.size>2_500_000 || !/^image\/(jpeg|png|webp)$/.test(ready.type)) throw Error();
      const transfer=new DataTransfer();
      transfer.items.add(ready);
      control.files=transfer.files;
      control.setCustomValidity("");
      setPicked(ready);
      setPreview(URL.createObjectURL(ready));
      setState("Fotografia este pregătită. Salvează fișa pentru a o încărca.");
    } catch {
      if (request!==sequence.current) return;
      control.value="";
      control.setCustomValidity("");
      setPicked(undefined);
      setPreview("");
      setState("Imaginea nu a putut fi pregătită. Alege alta sau salvează fără înlocuire.");
    }
  }
  return <section className="grid gap-3 rounded-xl border border-white/10 p-4" onDragOver={event=>event.preventDefault()}
    onDrop={event=>{event.preventDefault();void pick(event.dataTransfer.files[0]);}}>
    <Label title={source ? "Schimbă fotografia" : "Încarcă fotografie"}>
      <input ref={input} name="editorialPhoto" type="file" className={field}
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
        onChange={event=>void pick(event.target.files?.[0])} />
    </Label>
    <p className="text-sm text-zinc-400">Poți selecta din galerie sau trage o fotografie aici.</p>
    {state && <p role="status" className="text-sm text-brand">{state}</p>}
    {(preview || source) && <div className="aspect-[3/2] w-full max-w-80 overflow-hidden rounded-lg">
      {/* eslint-disable-next-line @next/next/no-img-element -- Local file previews use object URLs. */}
      <img src={preview || source} alt={alt??""} className="size-full object-cover" style={{objectPosition:`${x}% ${y}%`}} />
    </div>}
    <Label title="Text alternativ (ALT)"><input className={field} name="photoAlt" maxLength={200} defaultValue={alt} /></Label>
    <Label title="Încadrare orizontală"><input type="range" min={0} max={100} name="photoX" value={x} onChange={event=>setX(Number(event.target.value))} /></Label>
    <Label title="Încadrare verticală"><input type="range" min={0} max={100} name="photoY" value={y} onChange={event=>setY(Number(event.target.value))} /></Label>
    {source && <Check name="removeEditorialPhoto" title="Elimină fotografia din această fișă" />}
    {picked && <button className={secondary} type="button" onClick={()=>{sequence.current++;if(input.current){input.current.value="";input.current.setCustomValidity("");} setPicked(undefined);setPreview("");setState("");}}>Renunță la fotografia selectată</button>}
  </section>;
}