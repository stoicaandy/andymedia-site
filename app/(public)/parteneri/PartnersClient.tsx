"use client";

import Image from "next/image";
import Script from "next/script";
import Link from "next/link";
import { useMemo, useState, useRef, useEffect } from "react";

import { partnerVideo, videoAddress, videoSource } from "@/sanity/video-source";
import { SITE, whatsappUrl } from "@/app/data/site";
import { PARTNERS, type Partner, type PartnerCategory } from "@/app/data/partners";

const PAGE_TITLE = "Parteneri • Booking • Trupe • DJ • Foto-Video | ANDYmedia";
const PAGE_DESC =
  "Trupe exclusive, colaborări, DJ, foto-video și artiști cu care lucrăm. Booking în dezvoltare: adăugăm constant noi parteneri.";

const CATEGORIES: Array<{ key: PartnerCategory | "Toate"; label: string }> = [
  { key: "Toate", label: "Toate" },
  { key: "Trupe exclusive", label: "Trupe exclusive" },
  { key: "Trupe colaborări", label: "Colaborări" },
  { key: "DJ", label: "DJ" },
  { key: "Foto-Video", label: "Foto-Video" },
  { key: "Artiști", label: "Artiști" },
  { key: "Servicii", label: "Servicii" },
  { key: "Booking", label: "Booking" },
];

function normalize(s: string) {
  return s.toLowerCase().trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function IconLink({ href, label }: { href: string; label: string }) {
  const isExternal = /^https?:\/\//i.test(href);
  return (
    <a
      href={href}
      target={isExternal ? "_blank" : undefined}
      rel={isExternal ? "noopener noreferrer" : undefined}
      className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white/90 transition hover:bg-white/10 hover:text-white"
      aria-label={label}
      title={label}
    >
      <span className="h-2 w-2 rounded-full bg-white/50" />
      {label}
    </a>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold tracking-wide text-white/90 backdrop-blur-sm">
      {children}
    </span>
  );
}

function StatPill({ k, v }: { k: string; v: string | number }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/25 px-3 py-1.5 text-xs text-white/80 backdrop-blur-md">
      <span className="text-white font-semibold">{v}</span>
      <span className="text-white/60">{k}</span>
    </span>
  );
}

function categoryRank(c: PartnerCategory) {
  const order: Record<PartnerCategory, number> = {
    "Trupe exclusive": 10,
    DJ: 20,
    "Trupe colaborări": 30,
    "Artiști": 40,
    "Foto-Video": 50,
    "Servicii": 60,
    Booking: 99,
  };
  return order[c] ?? 999;
}

export default function PartnersClient({ baseUrl, partners = PARTNERS }: { baseUrl: string; partners?: Partner[] }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<PartnerCategory | "Toate">("Toate");
  const [profile, setProfile] = useState<{partner:Partner; video:boolean}>();

  const filtered = useMemo(() => {
    const nq = normalize(q);

    const arr = partners.filter((p) => {
      const inCat = cat === "Toate" ? true : p.category === cat;
      const hay = [p.name, p.city ?? "", p.category, p.description, ...(p.tags ?? [])].join(" ");
      const inQuery = nq.length === 0 ? true : normalize(hay).includes(nq);
      return inCat && inQuery;
    });

    arr.sort((a, b) => {
      const pa = a.priority ?? 100;
      const pb = b.priority ?? 100;
      if (pa !== pb) return pa - pb;

      const ca = categoryRank(a.category);
      const cb = categoryRank(b.category);
      if (ca !== cb) return ca - cb;

      return a.name.localeCompare(b.name, "ro");
    });

    return arr;
  }, [q, cat, partners]);

  const stats = useMemo(() => {
    const exclusiveCount = partners.filter((p) => p.exclusive).length;
    const total = partners.length;
    const cities = new Set(partners.map((p) => p.city).filter(Boolean) as string[]);
    return { exclusiveCount, total, citiesCount: cities.size };
  }, [partners]);

  const jsonLd = useMemo(() => {
    const items = partners.filter((p) => p.name && p.image).map((p) => ({
      "@type": "Organization",
      name: p.name,
      url: p.links?.website || p.links?.facebook || p.links?.instagram || undefined,
      image: new URL(p.image, baseUrl).href,
      areaServed: p.city ? { "@type": "City", name: p.city } : undefined,
      description: p.description,
      sameAs: [
        p.links?.website,
        p.links?.facebook,
        p.links?.instagram,
        p.links?.youtube,
        p.links?.tiktok,
        p.links?.spotify,
      ].filter(Boolean),
    }));

    return {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: PAGE_TITLE,
      description: PAGE_DESC,
      mainEntity: {
        "@type": "ItemList",
        itemListElement: items.map((it, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          item: it,
        })),
      },
    };
  }, [baseUrl, partners]);

  return (
    <>
      <Script
        id="parteneri-jsonld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* HERO + FILTERS */}
      <section className="mx-auto max-w-6xl px-8 md:px-10 pt-8 md:pt-10 pb-8">
        <h1 className="text-2xl md:text-3xl font-medium tracking-wide">
          Parteneri <span className="text-brand">.</span>
        </h1>

        <p className="mt-2 text-zinc-300/85 max-w-3xl">
          Caută rapid în listă sau filtrează pe categorie (DJ, trupe exclusive, colaborări etc.).
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          <StatPill k="Parteneri" v={stats.total} />
          <StatPill k="Exclusivi" v={stats.exclusiveCount} />
          <StatPill k="Orașe" v={stats.citiesCount} />
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-[1.2fr_auto] lg:items-start">
          {/* Search */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 md:p-5">
            <div className="text-[11px] uppercase tracking-[0.22em] text-zinc-300/70">
              Căutare rapidă
            </div>

            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Caută: nume, oraș, tag, descriere…"
              className="mt-3 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white/90 placeholder:text-white/40 outline-none focus:border-brand/40"
            />

            <div className="mt-4 flex flex-wrap gap-2">
              {CATEGORIES.filter(c => c.key === "Toate" || partners.some(p => p.category === c.key)).map((c) => {
                const active = cat === c.key;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setCat(c.key)}
                    className={[
                      "rounded-full border px-4 py-2 text-xs transition",
                      active
                        ? "border-brand/40 bg-brand/10 text-brand"
                        : "border-white/10 bg-white/[0.03] text-white/80 hover:bg-white/[0.06] hover:border-brand/30",
                    ].join(" ")}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  setCat("Toate");
                }}
                className="text-sm text-zinc-300/80 hover:text-white transition"
              >
                Reset filtre →
              </button>
            </div>
          </div>

          {/* CTA */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 md:p-5">
            <div className="text-[11px] uppercase tracking-[0.22em] text-zinc-300/70">
              Booking / recomandări
            </div>
            <p className="mt-2 text-sm text-zinc-300/85 leading-snug">
              Spune-ne data, orașul și tipul evenimentului — îți trimitem recomandări rapide.
            </p>

            <div className="mt-4">
              <Link
                href="/cere-oferta"
                className="brand-primary inline-flex rounded-xl border px-6 py-3 text-sm transition"
              >
                Cere ofertă
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* GRID */}
      <section className="mx-auto max-w-6xl px-8 md:px-10 pb-14">
        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-white/10 bg-black/30 p-10 text-center backdrop-blur-md">
            <div className="text-xl font-bold">Niciun rezultat</div>
            <p className="mt-2 text-white/75">Încearcă alt cuvânt-cheie sau schimbă filtrul.</p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p) => {
              const video = p.video ?? partnerVideo(p.youtubeEmbed);
              const source = videoSource(videoAddress(video));

              return (
                <article
                  key={p.id}
                  className="group relative overflow-hidden rounded-3xl border border-white/10 bg-black/30 transition hover:border-white/20 hover:bg-black/35 backdrop-blur-md"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden">
                    <Image
                      src={p.image || "/og/schela-lumini-iasi.jpg"}
                      style={{objectPosition: `${(p.imageHotspot?.x ?? .5)*100}% ${(p.imageHotspot?.y ?? .5)*100}%`}}
                      alt={p.imageAlt || `${p.name}${p.city ? ` - ${p.city}` : ""} - ANDYmedia partener`}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                      className="object-cover transition duration-500 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
                  </div>

                  <div className="p-5">
                    <Distinctions p={p} />

                    <h2 className="text-xl font-extrabold tracking-tight">{p.name}</h2>

                    <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-white/70">
                      {p.city ? <span>{p.city}</span> : null}
                      {p.tags?.length ? (
                        <>
                          <span className="text-white/30">•</span>
                          <span className="line-clamp-1">{p.tags.join(" · ")}</span>
                        </>
                      ) : null}
                    </div>

                    <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-white/80">
                      {p.description}
                    </p>

                    <PartnerLinks p={p} />
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                      <button type="button" className="min-h-11 text-sm font-semibold text-brand after:absolute after:inset-0 focus-visible:after:border-2 focus-visible:after:border-brand"
                        aria-label={`Vezi profilul · ${p.name}`} aria-haspopup="dialog" onClick={()=>setProfile({partner:p, video:false})}>Vezi profilul</button>
                      {source && <button className="relative z-10 rounded-2xl bg-white px-4 py-2 text-sm font-semibold text-black"
                        type="button" onClick={()=>setProfile({partner:p,video:true})}>Vezi video</button>}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {profile && <PartnerDialog p={profile.partner} showVideo={profile.video} close={()=>setProfile(undefined)} />}
    </>
  );
}

function Distinctions({p}:{p:Partner}) {
  const preferred = p.preferred ?? (!!p.priority && p.priority <= 10);
  return <div className="mb-3 flex flex-wrap gap-2">
    {preferred && <Chip>ANDYmedia Preferred</Chip>}
    {p.exclusive && <Chip>Exclusiv</Chip>}
    {!p.exclusive && p.collaborated && <Chip>Colaborat</Chip>}
    <Chip>{p.category}</Chip>{p.since && <Chip>din {p.since}</Chip>}
  </div>;
}

function PartnerLinks({p, expanded=false}:{p:Partner;expanded?:boolean}) {
  const contact = p.links?.contact;
  const whatsapp = contact && /^https?:\/\/(?:wa\.me|(?:api\.)?whatsapp\.com)\//i.test(contact);
  const links = new Map<string,string>();
  for (const [key,label] of [["website","Website"],["facebook","Facebook"],["instagram","Instagram"],["youtube","YouTube"],["tiktok","TikTok"],["spotify","Spotify"]] as const) {
    const url = p.links?.[key];
    if (url) links.set(url,label);
  }
  if (contact) links.set(contact, whatsapp ? "WhatsApp" : "Contact");
  if (expanded && !whatsapp) links.set(whatsappUrl(SITE.phoneE164),"WhatsApp ANDYmedia");
  return <div className="pointer-events-none relative z-10 mt-4 flex flex-wrap gap-2 [&>a]:pointer-events-auto">
    {[...links].map(([href,label]) => <IconLink key={href} href={href} label={label} />)}
  </div>;
}

function PartnerDialog({p,showVideo,close}:{p:Partner;showVideo:boolean;close:()=>void}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [play, setPlay] = useState(showVideo);
  const video = p.video ?? partnerVideo(p.youtubeEmbed);
  const source = videoSource(videoAddress(video));
  useEffect(()=>{
    const dialog = ref.current!;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    if(showVideo) dialog.querySelector("iframe,video")?.scrollIntoView({block:"center"});
    return () => { dialog.close(); document.body.style.overflow = previous; };
  },[showVideo]);
  return <dialog ref={ref} aria-labelledby="partner-heading" onCancel={close}
    onClick={e=>{if(e.target===e.currentTarget) close();}}
    className="m-auto max-h-[90dvh] w-[94vw] max-w-2xl overscroll-contain rounded-3xl border border-brand/40 bg-neutral-950 text-white backdrop:bg-black/85">
    <div className="sticky top-0 z-20 flex items-center justify-between gap-3 bg-neutral-950/95 px-5 py-3">
      <h2 id="partner-heading" className="text-xl font-semibold">{p.name}</h2>
      <button type="button" onClick={close} className="min-h-11 px-2 text-sm text-brand">Închide</button>
    </div>
    <div className="px-5 pb-6 sm:px-7">
      <div className="relative mb-5 h-[min(40dvh,22rem)] overflow-hidden rounded-xl bg-black">
        <Image src={p.image || "/og/schela-lumini-iasi.jpg"} alt={p.imageAlt || p.name} fill sizes="(max-width:700px) 94vw,640px" className="object-contain" />
      </div>
      <Distinctions p={p} />
      <p className="text-sm text-zinc-400">{[p.city,...(p.tags ?? [])].filter(Boolean).join(" · ")}</p>
      <p className="my-4 whitespace-pre-line leading-relaxed text-zinc-200">{p.description}</p>
      {source && (play ? <div>
        {source.src ? <video src={source.src} className="max-h-[65dvh] w-full" controls playsInline /> :
          <iframe title={video?.title || p.name} src={source.embed} allowFullScreen className={source.vertical ? "mx-auto aspect-[9/16] max-h-[60dvh] w-full max-w-xs" : "aspect-video w-full"} />}
      </div> : <button className="min-h-11 text-brand" type="button" onClick={()=>setPlay(true)}>Vezi video</button>)}
      <PartnerLinks p={p} expanded />
    </div>
  </dialog>;
}
