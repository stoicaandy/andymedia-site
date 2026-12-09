import Link from "next/link";
import { connection } from "next/server";
import { getEntries } from "@/sanity/content";
import { offerState } from "@/sanity/content-types";
import EditorialCardMedia from "./EditorialCardMedia";

type OffersSectionProps = {
  standalone?: boolean;
};

export default async function OffersSection({ standalone }: OffersSectionProps) {
  await connection();
  const entries = await getEntries("offer");
  const offers = standalone ? entries : entries.filter((offer) => offer.showOnHome && offerState(offer) === "active");
  return (
    <section
      id={standalone ? undefined : "oferte"}
      className={
        standalone ? "border-b border-white/5" : "scroll-mt-28 border-t border-white/5"
      }
    >
      <div className="mx-auto max-w-6xl px-8 md:px-10 py-12 md:py-14">
        <h2 className="text-xl md:text-2xl font-medium tracking-wide">
          Oferte <span className="text-amber-300">.</span>
        </h2>

        <p className="mt-2 text-gray-300 max-w-2xl">
          Pachete orientative pentru tipuri de evenimente (customizăm la proiect).
        </p>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {offers.map((offer) => (
            <article
              key={offer.slug}
              className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] focus-within:border-amber-300/50"
            >
              <EditorialCardMedia entry={offer} />

              <div className="p-5 md:p-6">
                <div className="flex items-start justify-between gap-4">
                  <h3 className="text-lg md:text-xl font-medium text-white/95">
                    <Link href={`/oferte/${offer.slug}`} className="after:absolute after:inset-0">
                      {offer.title}
                    </Link>
                  </h3>

                  <div className="text-[11px] uppercase tracking-[0.22em] text-zinc-300/60">
                    {offerState(offer) === "expired" ? "Expirată" : offerState(offer) === "inactive" ? "Inactivă" : offerState(offer) === "upcoming" ? "În curând" : offer.slug.toUpperCase()}
                  </div>
                </div>

                <p className="mt-2 text-sm text-zinc-300/85 leading-snug">
                  {offer.description}
                </p>

                <ul className="mt-4 space-y-2">
                  {offer.highlights?.map((b, idx) => (
                    <li key={idx} className="flex gap-3 text-sm text-zinc-200/85 leading-snug">
                      <span className="mt-[7px] h-[7px] w-[7px] rounded-full bg-amber-300/80 shrink-0" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>

                {offerState(offer) === "active" && <div className="mt-5 flex flex-wrap items-center gap-4">
                  <Link
                    href={`/cere-oferta?oferta=${encodeURIComponent(offer.slug)}`}
                    className="relative rounded-xl border border-amber-300/30 bg-amber-300/10 px-6 py-3 text-sm hover:border-amber-300/60 hover:bg-amber-300/15 transition"
                  >
                    Verifică disponibilitatea
                  </Link>

                  <Link
                    href={`/cere-oferta?oferta=${encodeURIComponent(offer.slug)}`}
                    className="relative text-sm text-zinc-200/80 hover:text-white transition"
                  >
                    Cere ofertă →
                  </Link>
                </div>}
              </div>
            </article>
          ))}
        </div>

        {!standalone && (
          <div className="mt-10">
            <Link
              href="/oferte"
              className="inline-flex rounded-xl border border-white/15 bg-white/5 px-7 py-4 text-sm hover:border-amber-300/50 hover:bg-white/10 transition"
            >
              Vezi toate ofertele →
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
