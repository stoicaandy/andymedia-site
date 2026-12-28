"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { businessModules, settingsModules } from "@/lib/business/platform";
import { primary, secondary } from "./ui";

const groups = [
  { label: "Inventar", links: [businessModules[0],businessModules[1],businessModules[2],businessModules[3]] },
  { label: "Oferte și tarife", links: [businessModules[11],businessModules[12],businessModules[7],businessModules[8],businessModules[9]] },
  { label: "Clienți și furnizori", links: [businessModules[10],{label:"Furnizori și subcontractori",href:"/gestiune/productie#furnizori"}] },
  { label: "Proiecte și evenimente", links: [businessModules[13],{label:"Eveniment nou",href:"/gestiune/productie?nou=1#eveniment"}] },
  { label: "Logistică și patrimoniu", links: [businessModules[5],businessModules[6],{label:"Etichete QR",href:"/gestiune/etichete"}] },
  { label: "Setări", links: [{label:"Toate setările",href:"/gestiune?sectiune=administrativ"}, ...settingsModules] },
];

export default function PlatformShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const query = useSearchParams();
  if (path === "/gestiune/autentificare" || path === "/gestiune/cont") return children;
  const current = path + (query.has("sectiune") ? `?sectiune=${query.get("sectiune")}` : query.has("calendar") ? `?calendar=${query.get("calendar")}` : "");
  const item = (href: string, label: string) => {
    const active = current === href.split("#")[0] || (href==="/gestiune/website" && current.startsWith("/gestiune/editorial/"));
    return <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined}
      className={`flex min-h-11 items-center rounded-xl border px-3 text-sm transition hover:border-brand/50 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-brand
      ${active ? "border-brand/35 bg-brand/10 text-brand" : "border-transparent text-zinc-300"}`}>{label}</Link>;
  };
  return <>
    <header className="sticky top-0 z-30 border-b border-white/10 bg-black/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className="mx-auto flex min-h-20 max-w-[1440px] items-center gap-3 px-4 md:px-6 lg:min-h-24 lg:px-8">
        <Link href="/gestiune" className="mr-auto flex min-w-0 items-center gap-2 sm:gap-4" onClick={() => setOpen(false)}>
          <Image src="/logo/logo.svg" alt="ANDYmedia" width={200} height={80} priority
            className="h-[50px] w-auto max-w-[130px] object-contain sm:h-[64px] sm:max-w-none lg:h-[76px]" />
          <span className="border-l border-white/15 pl-2 text-xs font-medium tracking-[0.21em] text-brand sm:pl-4">PRO</span>
        </Link>
        <button type="button" className={`${secondary} lg:hidden`} aria-expanded={open} aria-controls="platform-navigation" onClick={() => setOpen(!open)}>
          {open ? "Închide" : "Meniu"}
        </button>
        <Link className={primary+" max-sm:!hidden"} href="/gestiune/oferte/noua" onClick={() => setOpen(false)}>Ofertă nouă</Link>
        <form action="/gestiune/deconectare" method="post" className="hidden lg:block"><button className={secondary}>Deconectare</button></form>
      </div>
    </header>
    <div className="mx-auto grid max-w-[1440px] lg:grid-cols-[244px_minmax(0,1fr)]">
      <nav id="platform-navigation" aria-label="Administrare ANDYmedia" className={`${open ? "block" : "hidden"} border-b border-white/10 bg-black/60 p-4 backdrop-blur-lg lg:sticky lg:top-24 lg:block lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:border-b-0 lg:border-r lg:p-5`}>
        {item("/gestiune", "Panou central")}
        {item("/gestiune/website","Website")}
        {groups.map(({ label, links }) => <details key={label} className="mt-3 border-t border-white/10 pt-3" open={links.some(link=>current===link.href)||undefined}>
          <summary className="cursor-pointer px-3 pb-2 text-sm text-zinc-300">{label}</summary>
          {links.map(({ href, label }) => item(href, label))}
        </details>)}
        {item("/gestiune/echipe","Personal tehnic și transport")}
        {item("/gestiune/productie?calendar=all","Calendar")}
        {item("/gestiune/productie?calendar=finance#solduri","Finanțe și profitabilitate")}
        {item("/gestiune/documente-logistice#arhiva","Arhiva documentelor")}
        {item("/","Website public")}
        <form action="/gestiune/deconectare" method="post" className="mt-4 lg:hidden"><button className={secondary}>Deconectare</button></form>
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
    <nav aria-label="Acces rapid" className="pro-dock lg:hidden">
      {item("/gestiune", "Panou")}{item("/gestiune/productie","Evenimente")}{item("/gestiune/unitati#scanare","Scanare QR")}{item("/gestiune?sectiune=inventar","Inventar")}
    </nav>
  </>;
}
