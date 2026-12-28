"use client";

import { useEffect, useRef, useState } from "react";

export default function PartnerPreview() {
  const panel = useRef<HTMLDetailsElement>(null);
  const [values, setValues] = useState<Record<string,string>>({});
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    const form = panel.current?.closest("form");
    if (!form) return;
    let pending = false;
    const update = () => {
      const pairs = [...new FormData(form)].filter((entry): entry is [string, string] => typeof entry[1] === "string");
      setValues(Object.fromEntries(pairs));
    };
    const flag = (value: boolean) => { pending = value; setDirty(value); };
    const changed = () => { flag(true); update(); };
    const submit = () => flag(false);
    const leave = (e: BeforeUnloadEvent) => {
      if (pending) { e.preventDefault(); e.returnValue = true; }
    };
    const click = (e: MouseEvent) => {
      const link = e.target instanceof Element && e.target.closest("a");
      if (!pending || !link || link.target === "_blank" || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0 ||
          (link.pathname === location.pathname && link.search === location.search && link.hash)) return;
      if (!confirm("Ai modificări nesalvate. Părăsești profilul și renunți la ele?")) {
        e.preventDefault();
        e.stopPropagation();
      } else flag(false);
    };
    const traverse = (e:Event) => {
      if (!pending || (e as Event & {navigationType?:string}).navigationType!=="traverse" || !e.cancelable) return;
      if (!confirm("Părăsești profilul și renunți la modificările nesalvate?")) e.preventDefault();
      else flag(false);
    };
    const navigation=(window as Window & {navigation?:EventTarget}).navigation;
    navigation?.addEventListener("navigate",traverse);
    update();
    form.addEventListener("input", changed);
    form.addEventListener("change", changed);
    form.addEventListener("submit", submit);
    window.addEventListener("beforeunload", leave);
    document.addEventListener("click", click, true);
    return () => {
      navigation?.removeEventListener("navigate",traverse);
      form.removeEventListener("input", changed);
      form.removeEventListener("change", changed);
      form.removeEventListener("submit", submit);
      window.removeEventListener("beforeunload", leave);
      document.removeEventListener("click", click, true);
    };
  }, []);
  return <details ref={panel} className="rounded-xl border border-brand/40 p-4">
    <summary className="cursor-pointer">Previzualizează profilul și verifică linkurile{dirty && " · Modificări nesalvate"}</summary>
    <h3 className="mt-4 text-xl">{values.title}</h3>
    <p className="text-sm text-brand">{[values.partnerCategory,values.city,values.preferred && "ANDYmedia Preferred",values.exclusive && "Exclusiv"].filter(Boolean).join(" · ")}</p>
    <p className="my-3 whitespace-pre-line">{values.description}</p>
    <div className="flex flex-wrap gap-3">{Object.entries(values).map(([key,url]) =>
      key.startsWith("link-") && /^(https?:\/\/|tel:|mailto:|\/(?!\/))/i.test(url) ?
        <a key={key} href={url} className="underline" target="_blank" rel="noopener noreferrer">{key.slice(5)}</a> : null)}</div>
  </details>;
}
