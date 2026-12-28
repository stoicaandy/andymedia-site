"use client";

import { useEffect, useState } from "react";

type InstallPrompt = Event & { prompt(): Promise<void> };
const title = "Instalează ANDYmedia PRO";

export function PushReadiness() {
  const [capable,setCapable]=useState<boolean>();
  useEffect(()=>{
    // Capability detection only. Provisioning, consent and user subscriptions
    // must be configured together before any push delivery is enabled.
    const supported = window.isSecureContext && "PushManager" in window && "Notification" in window;
    if (navigator.serviceWorker && supported) {
      void navigator.serviceWorker.ready.then(worker=>setCapable(!!worker.pushManager));
    } else queueMicrotask(()=>setCapable(false));
  },[]);
  return <p className="text-sm text-zinc-300">Notificări Web Push · {capable===undefined?"Verificare browser":capable?"Browser compatibil":"Indisponibile în acest mod"}. Livrarea nu este activată.</p>;
}

export function InstallGuide() {
  return <div className="grid gap-2 text-sm leading-relaxed text-zinc-300">
    <p><strong>iPhone și iPad</strong> · În Safari, alege Partajare → Adaugă pe ecranul principal și deschide ca aplicație web.</p>
    <p><strong>Android</strong> · În Chrome, deschide meniul → Adaugă pe ecranul de pornire → Instalează.</p>
    <p><strong>Windows și macOS</strong> · În Chrome sau Edge, alege pictograma de instalare din bara de adrese sau opțiunea de instalare din meniu. În Safari pe Mac, alege Fișier → Adaugă în Dock.</p>
    <p>Deschide aplicația și autentifică-te. Lucrul cu datele firmei necesită internet.</p>
  </div>;
}

export default function InstallApp() {
  const [platform,setPlatform]=useState<"apple"|"android"|"desktop">();
  const [prompt, setPrompt] = useState<InstallPrompt>();
  const [show, setShow] = useState(false);
  const [update, setUpdate] = useState(false);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const standalone = matchMedia("(display-mode: standalone)");
    const display = () => {
      setPlatform(/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1)
        ? "apple" : /Android/.test(navigator.userAgent) ? "android" : "desktop");
      setShow(!standalone.matches && !(navigator as Navigator & {standalone?: boolean}).standalone);
    };
    const offer = (e: Event) => { e.preventDefault(); setPrompt(e as InstallPrompt); };
    const installed = () => setShow(false);
    const network = () => setOffline(!navigator.onLine);
    const restore = (e: PageTransitionEvent) => { if (e.persisted) location.reload(); };
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("andymedia-pro-session") : null;
    if (channel) channel.onmessage = e => {
      if(e.data === "logout") location.replace("/gestiune/autentificare");
    };
    const logout = (e: SubmitEvent) => {
      if (e.target instanceof HTMLFormElement && e.target.getAttribute("action") === "/gestiune/deconectare")
        channel?.postMessage("logout");
    };
    display();
    network();
    standalone.addEventListener("change", display);
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", installed);
    window.addEventListener("pageshow", restore);
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    document.addEventListener("submit", logout);
    const sw = navigator.serviceWorker;
    let controlled = !!sw?.controller;
    const change = () => {
      if (controlled) setUpdate(true);
      controlled = true;
    };
    sw?.addEventListener("controllerchange", change);
    const check = () => {
      if (!document.hidden && navigator.onLine) void sw?.getRegistration("/gestiune").then(reg => reg?.update()).catch(() => {});
    };
    void sw?.register("/gestiune/sw.js", {scope:"/gestiune", updateViaCache:"none"}).catch(() => {});
    document.addEventListener("visibilitychange", check);
    return () => {
      channel?.close();
      standalone.removeEventListener("change", display);
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", installed);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
      document.removeEventListener("submit", logout);
      sw?.removeEventListener("controllerchange", change);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return <>
    {(update || offline) && <aside role="status" className="fixed inset-x-0 top-[env(safe-area-inset-top)] z-50 bg-brand p-3 text-center text-sm text-black">
      {offline ? "Fără internet. Păstrează pagina deschisă și salvează după reconectare." :
        <>O versiune nouă ANDYmedia PRO este disponibilă. Salvează înainte de actualizare.{" "}
          <button type="button" className="underline" onClick={()=>{ if(confirm("Ai salvat toate modificările? Pagina se va reîncărca.")) location.reload(); }}>Actualizează</button>{" "}
          <button type="button" className="underline" onClick={()=>setUpdate(false)}>Mai târziu</button></>}
    </aside>}
    {show && <footer className="mx-auto max-w-xl px-5 pb-5 text-center text-sm text-brand [&_details>div]:text-left">
      {prompt ? <button type="button" onClick={async()=>{setPrompt(undefined); await prompt.prompt();}}>{title}</button> :
        <details><summary className="mb-2 cursor-pointer">{title}</summary>
          <div className="text-zinc-300">{platform==="apple" ? "În Safari, alege Partajare → Adaugă pe ecranul principal → Adaugă." :
            platform==="android" ? "În Chrome, alege din meniu Adaugă pe ecranul de pornire → Instalează." :
            "În Chrome sau Edge, deschide meniul de instalare a aplicației. În Safari, alege Fișier → Adaugă în Dock."}</div>
        </details>}
    </footer>}
  </>;
}
