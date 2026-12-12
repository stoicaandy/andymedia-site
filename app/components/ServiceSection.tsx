import Link from "next/link";
import { PortableText, type PortableTextComponents } from "@portabletext/react";
import type { GearRow } from "@/app/data/gear-table";
import { offerState, type EditorialVideo as MediaVideo } from "@/sanity/content-types";
import { safeEditorialLink, slugPattern } from "@/sanity/editorial";
import { imageUrl } from "@/sanity/images";
import type { RelatedContent, ServiceDocument } from "@/sanity/service-types";
import { resolveVideoPreview } from "@/sanity/video-preview";
import ZoomSingleCard from "./ZoomSingleCard";
import EditorialVideo from "./EditorialVideo";

const button = "inline-flex items-center justify-center rounded-md px-5 py-3 text-sm transition";
const secondary = "border border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10";

function isAction(href: unknown): href is string {
  return safeEditorialLink(href) || typeof href === "string" && href.startsWith("#") && slugPattern.test(href.slice(1));
}

async function ServiceVideo({ service, video }: { service: ServiceDocument; video: MediaVideo }) {
  const preview = await resolveVideoPreview(video, service.image);
  return preview ? <EditorialVideo title={video.title || service.title} {...preview} /> : null;
}

function bodyComponents(service: ServiceDocument): PortableTextComponents {
  return {
    types: {
      editorialImage: ({ value }) => {
        const src = imageUrl(value);
        return src ? <ZoomSingleCard src={src} alt={value.alt || service.title} label={value.title || value.alt || service.title} hint={value.caption} /> : null;
      },
      editorialVideo: ({ value }) => <ServiceVideo service={service} video={value} />,
    },
    list: {
      bullet: ({ children }) => <ul className="list-disc space-y-1 pl-6">{children}</ul>,
      number: ({ children }) => <ol className="list-decimal space-y-1 pl-6">{children}</ol>,
    },
    marks: {
      link: ({ value, children }) => {
        const href = value?.href;
        return isAction(href) ? <a href={href} className="text-brand underline">{children}</a> : <>{children}</>;
      },
    },
  };
}

function Details({ label, lines, highlight = false }: { label: string; lines?: string[]; highlight?: boolean }) {
  if (!lines?.length) return null;
  return <div className={`rounded-xl border p-5 ${highlight ? "border-brand/30 bg-brand/10" : "border-white/10 bg-black/20"}`}>
    <p className={`text-sm ${highlight ? "text-brand" : "text-zinc-400"}`}>{label}</p>
    <ul className="mt-3 list-inside list-disc space-y-2 text-zinc-200">
      {lines.map((text, index) => <li key={index}>{text}</li>)}
    </ul>
  </div>;
}

function Related({ label, items, path }: { label: string; items?: RelatedContent[]; path: string }) {
  const links = (items ?? []).filter(({ slug }) => slugPattern.test(slug));
  if (!links.length) return null;
  return <div className="mt-5">
    <h3 className="mb-2 text-sm font-medium">{label}</h3>
    <ul className="flex flex-wrap gap-2">{links.map(({ slug, title }) => <li key={slug}>
      <Link href={`${path}/${slug}`} className={`${button} ${secondary} !px-3 !py-2`}>{title}</Link>
    </li>)}</ul>
  </div>;
}

export default function ServiceSection({ service, equipment }: { service: ServiceDocument; equipment: (GearRow & { detailSlug?: string })[] }) {
  const technical = service.layout === "technical";
  const simple = service.layout === "simple";
  const photo = imageUrl(service.image);
  const hasMedia = Boolean(photo || service.video);
  const offers = service.offers?.filter((item) => offerState(item) === "active");

  return <section id={service.anchor} aria-labelledby={`${service.anchor}-title`}
    className={`scroll-mt-[calc(6rem+env(safe-area-inset-top))] rounded-2xl border border-white/10 bg-white/5 lg:scroll-mt-[calc(7rem+env(safe-area-inset-top))] ${technical ? "overflow-hidden" : "p-8 md:p-10"}`}>
    <div className={`grid grid-cols-1 ${technical ? "gap-0" : "items-start gap-8"} ${hasMedia ? "lg:grid-cols-12" : ""}`}>
      <div className={`${hasMedia ? "lg:col-span-7" : ""} ${technical ? "p-8 md:p-10" : ""}`}>
        <h2 id={`${service.anchor}-title`} className="text-2xl font-medium md:text-3xl">{service.title}</h2>
        <p className="mt-4 max-w-4xl leading-relaxed text-zinc-300">{service.description}</p>
        {technical && (service.expectation || !!service.risks?.length) && <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
          {service.expectation && <div className="rounded-xl border border-white/10 bg-black/20 p-5">
            <p className="text-sm text-zinc-400">Ce crede clientul:</p>
            <p className="mt-2 leading-relaxed text-zinc-200">{service.expectation}</p>
          </div>}
          <Details label={service.risksHeading || "Cu ce te poți alege (de obicei):"} lines={service.risks} />
        </div>}
        {technical && !!service.benefits?.length && <div className="mt-6">
          <Details label={service.benefitsHeading || "Ce facem noi (ANDYmedia):"} lines={service.benefits} highlight />
        </div>}
        {!technical && !simple && (!!service.risks?.length || !!service.benefits?.length) && <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <Details label={service.risksHeading || "Ce primești"} lines={service.risks} />
          <Details label={service.benefitsHeading || "Ce facem noi:"} lines={service.benefits} highlight />
        </div>}
        {simple && !!service.benefits?.length && <ul className="mt-6 list-inside list-disc space-y-2 text-zinc-300">
          {service.benefits.map((text, index) => <li key={index}>{text}</li>)}
        </ul>}
        {!!equipment.length && <div className="mt-6 rounded-xl border border-white/10 bg-black/20 p-5">
          <h3 className="text-sm font-medium text-zinc-200">{service.inventoryTitle || "Inventar"}</h3>
          <ul className="mt-3 divide-y divide-white/10 text-sm text-zinc-300">
            {equipment.map((item) => <li key={item.nr} className="flex items-start justify-between gap-4 py-3 last:pb-0">
              <div>
                {item.detailSlug ? <Link href={`/echipamente/${item.detailSlug}`} className="font-medium text-zinc-300 underline underline-offset-4 hover:text-brand focus-visible:text-brand">
                  {item.name}
                </Link> : <span className="font-medium text-zinc-100">{item.name.replace(/ \d+ kg – /, " – ")}</span>}
                <p className="mt-1">{item.description}</p>
                {item.notes && item.notes !== "Bucată" && <p className="mt-1">{item.notes}</p>}
              </div>
              <span className="shrink-0 text-brand">{item.stock}</span>
            </li>)}
          </ul>
        </div>}
        {service.note && <p className={`mt-5 max-w-4xl leading-relaxed ${service.layout === "rental" ? "text-zinc-300" : "text-sm text-zinc-400"}`}>{service.note}</p>}
        {!!service.body?.length && <div className="mt-5 space-y-4 leading-relaxed text-zinc-300"><PortableText value={service.body} components={bodyComponents(service)} /></div>}
        {service.layout === "rental" && <p className="mt-3 text-sm text-zinc-400">Trimite-ne data, locația și dimensiunile dorite pentru a discuta disponibilitatea, transportul și montajul.</p>}
        {!!service.actions?.length && <div className="mt-7 flex flex-wrap gap-3">
          {service.actions.filter(({ href }) => isAction(href)).map(({ href, label, primary }, index) => (
            <Link key={index} href={href} className={`${button} ${primary ? "brand-primary font-medium text-black hover:bg-brand" : secondary}`}>{label}</Link>
          ))}
        </div>}
        <Related label="Proiecte în portofoliu" items={service.projects} path="/portofoliu" />
        <Related label="Oferte active" items={offers} path="/oferte" />
      </div>
      {hasMedia && <div className={`space-y-4 lg:col-span-5 ${technical ? "border-t border-white/10 bg-black/30 p-6 md:p-8 lg:border-t-0 lg:border-l" : ""}`}>
        {photo && <ZoomSingleCard src={photo} alt={service.image?.alt || service.title}
          label={service.image?.title || "Detaliu tehnic"} hint={service.image?.caption} />}
        {service.video && <ServiceVideo service={service} video={service.video} />}
      </div>}
    </div>
  </section>;
}
