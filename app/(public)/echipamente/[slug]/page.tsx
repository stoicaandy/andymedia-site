import { PortableText } from "@portabletext/react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import EditorialVideo from "@/app/components/EditorialVideo";
import ServiceLinks from "@/app/components/ServiceLinks";
import ZoomSingleCard from "@/app/components/ZoomSingleCard";
import { SITE } from "@/app/data/site";
import { safeEditorialLink } from "@/sanity/editorial";
import { getEquipmentDetail, isEquipmentPreview } from "@/sanity/equipment-content";
import { resolveVideoPreview } from "@/sanity/video-preview";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const entry = await getEquipmentDetail(slug);
  if (!entry) notFound();
  const { row } = entry;
  const url = `${SITE.url}/echipamente/${slug}`;
  return {
    title: row.name,
    description: row.description,
    alternates: { canonical: url },
    robots: isEquipmentPreview() ? { index: false, follow: false } : undefined,
    openGraph: {
      title: row.name, description: row.description, url, type: "website", locale: "ro_RO",
      images: row.photos[0] ? [{ url: new URL(row.photos[0].src, SITE.url).href, alt: row.photos[0].alt }] : undefined,
    },
  };
}

export default async function EquipmentPage({ params }: Props) {
  const { slug } = await params;
  const entry = await getEquipmentDetail(slug);
  if (!entry) notFound();
  const { row, document } = entry;
  const video = document.video ? await resolveVideoPreview(document.video, document.gallery?.[0]) : null;
  const sheet = document.technicalSheetUrl;
  const publicSheet = sheet?.startsWith("https://cdn.sanity.io/files/") ? sheet : null;
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: row.name,
    description: row.description,
    url: `${SITE.url}/echipamente/${slug}`,
    image: row.photos.map(({ src }) => new URL(src, SITE.url).href),
    manufacturer: row.manufacturer ? { "@type": "Organization", name: row.manufacturer } : undefined,
    model: row.model || undefined,
  };
  return <main className="relative mx-auto max-w-6xl px-8 pb-16 pt-28 text-white md:px-10">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
    <Link href="/echipamente" className="text-sm text-zinc-300 underline underline-offset-4 hover:text-brand">Toate echipamentele</Link>
    <h1 className="mt-4 text-3xl font-medium md:text-4xl">{row.name}</h1>
    <p className="mt-4 text-zinc-200">{row.description}</p>
    {row.stock && <p className="mt-2 text-sm text-zinc-400">Stoc total · {row.stock}</p>}
    {row.notes && <p className="mt-2 text-sm text-zinc-400">{row.notes}</p>}
    {!!document.body?.length && <div className="mt-6 max-w-3xl space-y-3 text-zinc-200">
      <PortableText value={document.body} components={{ marks: { link: ({ value, children }) =>
        safeEditorialLink(value?.href) ? <a href={value.href} className="underline">{children}</a> : <>{children}</>,
      } }} />
    </div>}
    {!!document.specifications?.length && <dl className="mt-6 max-w-3xl divide-y divide-white/10 rounded-xl border border-white/10 bg-black/35 px-5">
      {document.specifications.map(({ _key, label, value }) =>
        <div key={_key} className="grid gap-1 py-3 sm:grid-cols-2"><dt className="text-zinc-400">{label}</dt><dd>{value}</dd></div>,
      )}
    </dl>}
    {!!row.photos.length && <div className="mt-8 grid gap-5 md:grid-cols-2">
      {row.photos.map(({ key, src, alt }) => <ZoomSingleCard key={key} src={src} alt={alt} label={alt} />)}
    </div>}
    {video && <div className="mt-8 max-w-3xl"><EditorialVideo title={document.video?.title || row.name} {...video} /></div>}
    <ServiceLinks services={row.serviceLinks} variant="equipment" />
    <div className="mt-8 flex flex-wrap items-center gap-4">
      <Link href="/cere-oferta" className="rounded-md brand-primary px-4 py-3 text-sm font-medium text-black hover:bg-brand">Cere ofertă</Link>
      {publicSheet && <a href={publicSheet} className="text-sm text-zinc-300 underline hover:text-brand">Fișă tehnică PDF</a>}
    </div>
  </main>;
}
