"use client";

import Image from "next/image";
import Script from "next/script";
import Link from "next/link";
import { useMemo, useState } from "react";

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

/** ✅ Extrage ID-ul YouTube din ID simplu sau URL (watch, shorts, youtu.be). */
function getYouTubeId(input?: string): string | undefined {
  if (!input) return undefined;

  const raw = input.trim();

  // deja e ID (11 char), acceptăm direct
  if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;

  // încearcă să parseze ca URL
  try {
    const url = new URL(raw);

    // watch?v=
    const v = url.searchParams.get("v");
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;

    // youtu.be/<id>
    if (url.hostname.includes("youtu.be")) {
      const id = url.pathname.split("/").filter(Boolean)[0];
      if (id && /^[a-zA-Z0-9_-]{11}$/.test(id)) return id;
    }

    // youtube.com/shorts/<id>
    const parts = url.pathname.split("/").filter(Boolean);
    const shortsIdx = parts.indexOf("shorts");
    if (shortsIdx >= 0) {
      const id = parts[shortsIdx + 1];
      if (id && /^[a-zA-Z0-9_-]{11}$/.test(id)) return id;
    }

    // youtube.com/embed/<id>
    const embedIdx = parts.indexOf("embed");
    if (embedIdx >= 0) {
      const id = parts[embedIdx + 1];
      if (id && /^[a-zA-Z0-9_-]{11}$/.test(id)) return id;
    }
  } catch {
    // nu e URL valid → ignorăm
  }

  // fallback: regex (în caz de input ciudat)
  const m =
    raw.match(/v=([a-zA-Z0-9_-]{11})/) ||
    raw.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/) ||
    raw.match(/shorts\/([a-zA-Z0-9_-]{11})/) ||
    raw.match(/embed\/([a-zA-Z0-9_-]{11})/);

  return m?.[1];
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
  const [yt, setYt] = useState<{ open: boolean; title?: string; id?: string }>({ open: false });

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
              {CATEGORIES.map((c) => {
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
              const ytId = getYouTubeId(p.youtubeEmbed);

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
                    <div className="mb-3 flex flex-wrap gap-2">
                      {p.priority && p.priority <= 10 ? <Chip>ANDYmedia Preferred</Chip> : null}
                      {p.exclusive ? <Chip>Exclusiv</Chip> : null}
                      {!p.exclusive && p.collaborated ? <Chip>Colaborat</Chip> : null}
                      <Chip>{p.category}</Chip>
                      {p.since ? <Chip>din {p.since}</Chip> : null}
                    </div>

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

                    <div className="mt-4 flex flex-wrap gap-2">
                      {p.links?.website ? <IconLink href={p.links.website} label="Website" /> : null}
                      {p.links?.facebook ? <IconLink href={p.links.facebook} label="Facebook" /> : null}
                      {p.links?.instagram ? <IconLink href={p.links.instagram} label="Instagram" /> : null}
                      {p.links?.youtube ? <IconLink href={p.links.youtube} label="YouTube" /> : null}
                      {p.links?.tiktok ? <IconLink href={p.links.tiktok} label="TikTok" /> : null}
                      {p.links?.spotify ? <IconLink href={p.links.spotify} label="Spotify" /> : null}

                      {p.links?.contact ? (
                        /^\/|^#/.test(p.links.contact) ? (
                          <Link
                            href={p.links.contact}
                            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white/90 transition hover:bg-white/10 hover:text-white"
                            aria-label="Contact"
                            title="Contact"
                          >
                            <span className="h-2 w-2 rounded-full bg-white/50" />
                            Contact
                          </Link>
                        ) : (
                          <IconLink href={p.links.contact} label="Contact" />
                        )
                      ) : null}
                    </div>

                    <div className="mt-5 flex items-center justify-between">
                      <div className="text-xs text-white/55">Linkuri oficiale & demo</div>

                      {ytId ? (
                        <button
                          onClick={() => setYt({ open: true, title: p.name, id: ytId })}
                          className="inline-flex items-center justify-center rounded-2xl bg-white px-4 py-2 text-sm font-semibold text-neutral-950 transition hover:bg-white/90"
                          type="button"
                        >
                          Vezi video
                        </button>
                      ) : (
                        <span className="text-xs text-white/40">—</span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* YT MODAL */}
      {yt.open && yt.id ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="YouTube preview"
          onClick={() => setYt({ open: false })}
        >
          <div
            className="w-full max-w-4xl overflow-hidden rounded-3xl border border-white/10 bg-black"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div className="text-sm font-semibold text-white/90">
                {yt.title ? `Preview: ${yt.title}` : "Preview"}
              </div>
              <button
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white/90 hover:bg-white/10"
                onClick={() => setYt({ open: false })}
                type="button"
              >
                Închide
              </button>
            </div>
            <div className="relative aspect-video w-full">
              <iframe
                className="absolute inset-0 h-full w-full"
                src={`https://www.youtube-nocookie.com/embed/${yt.id}?autoplay=0&rel=0`}
                title="YouTube video player"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
