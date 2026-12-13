
"use client";

import Link from "next/link";
import { useState } from "react";
import { SITE as defaults } from "@/app/data/site";
import PhotoLightbox from "@/app/components/PhotoLightbox";
import ServiceLinks from "@/app/components/ServiceLinks";
import type { EquipmentRow } from "@/sanity/equipment-content";

function searchText(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export default function EchipamenteClient({ rows, managed, contacts }: { contacts:Record<string,string>; rows: EquipmentRow[]; managed: boolean }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [selected, setSelected] = useState<{ row: EquipmentRow; index: number } | null>(null);
  const SITE={...defaults,...contacts};
  const email = SITE.email || "office@andymedia.ro";
  const categories = [...new Set(rows.flatMap((row) => row.category ? [row.category] : []))]
    .sort((a, b) => a.localeCompare(b, "ro"));
  const term = searchText(search.trim());
  const visibleRows = rows.filter((row) =>
    (!category || row.category === category) &&
    searchText([row.nr, row.name, row.model, row.manufacturer, row.category].join(" ")).includes(term),
  );
  const gallery = visibleRows.filter((row) => row.photos.length);
  const photoCount = gallery.reduce((count, row) => count + row.photos.length, 0);

  const scrollToImage = (nr: number) => {
    const el = document.getElementById(`img-${nr}`);

    if (!el) return;

    el.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });

    history.replaceState(null, "", `#img-${nr}`);
  };

  return (
    <main className="relative min-h-screen text-white">
      <div id="top" />

      <div className="relative z-10 isolate pt-20 md:pt-24">

        {/* HERO */}
        <section className="bg-black/35 border-b border-white/10">
          <div className="mx-auto max-w-6xl px-8 md:px-10 py-12 md:py-16">

            <h1 className="text-3xl md:text-4xl font-medium tracking-wide">
              Echipamente{" "}
              <span className="text-brand">PRO</span>
            </h1>

            <p className="mt-4 max-w-3xl text-zinc-200/90 leading-relaxed">
              Echipamente profesionale pentru sonorizare,
              mixaj live, monitorizare, lumini de scenă,
              ecrane LED și producție tehnică pentru evenimente.
            </p>

            <p className="mt-3 max-w-3xl text-zinc-300/85 leading-relaxed text-sm md:text-base">
              Sistemele și echipamentele ANDYmedia sunt
              configurate în funcție de cerințele tehnice,
              locația și dimensiunea fiecărui proiect.
              Ofertele sunt personalizate pentru concerte,
              festivaluri, conferințe, evenimente corporate
              și producții speciale.
            </p>

            <p className="mt-3 text-zinc-300/70 text-sm">
              Iași • România •{" "}
              <a
                href={`tel:${SITE.phoneE164}`}
                className="hover:text-brand transition"
              >
                {SITE.phoneNational}
              </a>
              {" • "}
              <a
                href={`mailto:${email}`}
                className="hover:text-brand transition"
              >
                {email}
              </a>
            </p>

          </div>
        </section>

        {/* TABEL */}
        <section className="border-t border-white/5">
          <div className="mx-auto max-w-6xl px-8 md:px-10 py-12">

            {managed && (
              <div className="mb-5 flex flex-wrap items-end gap-3">
                <label className="w-full text-sm text-zinc-300 sm:max-w-72">
                  Caută echipamente
                  <input type="search" value={search} onChange={(event) => setSearch(event.target.value)}
                    className="mt-1 min-h-11 w-full rounded-md border border-white/15 bg-black/40 px-3 text-base text-white" />
                </label>
                {categories.length > 0 && <label className="w-full text-sm text-zinc-300 sm:max-w-64">
                  Categorie
                  <select value={category} onChange={(event) => setCategory(event.target.value)}
                    className="mt-1 min-h-11 w-full rounded-md border border-white/15 bg-zinc-900 px-3 text-base text-white">
                    <option value="">Toate categoriile</option>
                    {categories.map((name) => <option key={name}>{name}</option>)}
                  </select>
                </label>}
              </div>
            )}
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/35 backdrop-blur">

              <table className="w-full text-sm">

                <caption className="sr-only">
                  Inventar echipamente profesionale ANDYmedia
                  pentru sonorizare, lumini, video și producție
                  tehnică de evenimente.
                </caption>

                <thead className="bg-white/5 text-zinc-200">
                  <tr>
                    <th
                      scope="col"
                      className="text-left px-5 py-4 uppercase tracking-[0.18em] text-xs"
                    >
                      #
                    </th>

                    <th
                      scope="col"
                      className="text-left px-5 py-4 uppercase tracking-[0.18em] text-xs"
                    >
                      Denumire
                    </th>

                    <th
                      scope="col"
                      className="text-left px-5 py-4 uppercase tracking-[0.18em] text-xs hidden md:table-cell"
                    >
                      Descriere
                    </th>

                    <th
                      scope="col"
                      className="text-left px-5 py-4 uppercase tracking-[0.18em] text-xs"
                    >
                      Stoc
                    </th>

                    <th
                      scope="col"
                      className="text-left px-5 py-4 uppercase tracking-[0.18em] text-xs hidden md:table-cell"
                    >
                      Mențiuni
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {visibleRows.map((it) => {
                    const hasImage = it.photos.length > 0;
                    const href = hasImage
                      ? `#img-${it.nr}`
                      : undefined;

                    return (
                      <tr
                        key={it.nr}
                        className={[
                          "border-t border-white/10",
                          href
                            ? "hover:bg-white/5 cursor-pointer"
                            : "",
                        ].join(" ")}
                        onClick={() => {
                          if (href) {
                            scrollToImage(it.nr);
                          }
                        }}
                        title={
                          href
                            ? "Click → vezi imaginea"
                            : "Imaginea nu este încă disponibilă"
                        }
                      >

                        <td className="px-5 py-4 text-zinc-200 font-medium">
                          #{it.nr}
                        </td>

                        <td className="px-5 py-4 text-white/95 font-medium">

                          <div className="flex items-center gap-2">

                            {href ? (
                              <a
                                href={href}
                                onClick={(event) => {
                                  event.preventDefault();
                                  event.stopPropagation();
                                  scrollToImage(it.nr);
                                }}
                              >
                                {it.name}
                              </a>
                            ) : (
                              <span>{it.name}</span>
                            )}

                            {href && (
                              <span className="text-[10px] uppercase tracking-[0.22em] text-brand/80">
                                view
                              </span>
                            )}

                          </div>

                          <div className="mt-1 text-xs text-zinc-400 md:hidden">
                            {it.notes}
                          </div>

                          {it.detailSlug && <Link href={`/echipamente/${it.detailSlug}`}
                            onClick={(event) => event.stopPropagation()}
                            className="mt-1 inline-block text-xs text-zinc-300 underline underline-offset-4 hover:text-brand focus-visible:text-brand">
                            Detalii tehnice
                          </Link>}
                          {!hasImage && it.serviceLinks?.length ? <ServiceLinks services={it.serviceLinks} variant="equipment" className="mt-2" /> : null}
                        </td>

                        <td className="px-5 py-4 text-zinc-300 hidden md:table-cell">
                          {it.description}
                        </td>

                        <td className="px-5 py-4 text-zinc-300">
                          {it.stock}
                        </td>

                        <td className="px-5 py-4 text-zinc-300 hidden md:table-cell">
                          {it.notes}
                        </td>

                      </tr>
                    );
                  })}
                  {!visibleRows.length && <tr><td colSpan={5} className="px-5 py-5 text-zinc-300">
                    Nu există echipamente pentru selecția curentă.
                  </td></tr>}
                </tbody>
              </table>
            </div>

            {/* GALERIE */}
            <div className="mt-12">

              <div className="flex items-end justify-between gap-4 flex-wrap">

                <div>
                  <h2 className="text-2xl md:text-3xl font-medium tracking-wide">
                    Galerie echipamente{" "}
                    <span className="text-brand">#</span>
                  </h2>

                  <p className="mt-3 text-zinc-300/90">
                    Descoperă echipamentele profesionale
                    din inventarul ANDYmedia, utilizate
                    în producția tehnică a evenimentelor.
                  </p>
                </div>

                <div
                  className="text-xs text-zinc-400"
                  aria-live="polite"
                >
                  {photoCount} fotografii
                </div>

              </div>

              <div className="mt-10 grid grid-cols-1 lg:grid-cols-2 gap-8">

                {gallery.map((row, idx) => {
                  const [photo, ...extraPhotos] = row.photos;
                  const loadingMode = idx < 4 ? "eager" : "lazy";

                  return (
                    <article
                      key={row.nr}
                      id={`img-${row.nr}`}
                      className="overflow-hidden rounded-3xl border border-white/10 bg-black/35 backdrop-blur scroll-mt-24 md:scroll-mt-28"
                    >

                      <div className="relative">

                        <button
                          type="button"
                          className="block w-full text-left"
                          onClick={() => setSelected({ row, index: 0 })}
                          aria-label={`Deschide imaginea ${photo.alt}`}
                          title="Click → zoom"
                        >

                          {/* eslint-disable-next-line @next/next/no-img-element -- Sanity CDN supplies the responsive sources and separate zoom original. */}
                          <img
                            src={photo.src}
                            srcSet={photo.srcSet}
                            sizes="(min-width: 1024px) 50vw, 100vw"
                            alt={photo.alt}
                            className="w-full h-auto block cursor-zoom-in"
                            loading={loadingMode}
                            decoding="async"
                          />

                        </button>

                        <div className="absolute top-4 left-4 rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs tracking-[0.22em] uppercase text-zinc-200">
                          #{row.nr}
                        </div>

                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />

                      </div>

                      <div className="p-6">

                        <h3 className="text-lg font-medium text-white">
                          {row.name}
                        </h3>
                        <div className="mt-1 text-sm text-zinc-300">
                          {[row.description, row.stock, row.notes].filter(Boolean).join(" • ")}
                        </div>
                        {extraPhotos.length > 0 && (
                          <div className="mt-4 flex flex-wrap gap-2">
                            {extraPhotos.map((item, index) => (
                              <button key={item.key} type="button" aria-label={`Deschide imaginea ${item.alt}`}
                                className="h-14 w-16 overflow-hidden rounded border border-white/15 hover:border-brand"
                                onClick={() => setSelected({ row, index: index + 1 })}>
                                {/* eslint-disable-next-line @next/next/no-img-element -- The image sources already use the Sanity CDN. */}
                                <img src={item.src} srcSet={item.srcSet} sizes="64px" alt="" className="h-full w-full object-cover" loading="lazy" />
                              </button>
                            ))}
                          </div>
                        )}
                        <ServiceLinks services={row.serviceLinks} variant="equipment" />

                      </div>
                    </article>
                  );
                })}

                {!photoCount && (
                  <div className="rounded-3xl border border-white/10 bg-black/35 p-8 text-zinc-300">
                    Galeria foto va fi actualizată.
                  </div>
                )}

              </div>
            </div>
          </div>
        </section>

        <footer className="border-t border-white/5">
          <div className="mx-auto max-w-6xl px-8 md:px-10 py-10 text-sm text-zinc-400">
            ANDYmedia • Event Production • Technical Rentals
          </div>
        </footer>

      </div>

      {/* LIGHTBOX */}
      {selected && <PhotoLightbox
        open
        onClose={() => setSelected(null)}
        images={selected.row.photos.map(({ zoomSrc, alt }) => ({ src: zoomSrc, alt }))}
        startIndex={selected.index}
      />}

    </main>
  );
}
