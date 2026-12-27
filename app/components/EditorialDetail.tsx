import { PortableText, type PortableTextComponents } from "@portabletext/react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { SITE, SITE_URL } from "@/app/data/site";
import { getEntry } from "@/sanity/content";
import { offerState, type EditorialEntry, type EditorialImage, type EditorialVideo as Video } from "@/sanity/content-types";
import { editorialPath, safeEditorialLink, sections, type EditorialType } from "@/sanity/editorial";
import { defaultImage, imageUrl } from "@/sanity/images";
import { newsCoverVideo, resolveEntryVideo, resolveVideoPreview } from "@/sanity/video-preview";
import EditorialShare from "./EditorialShare";
import EditorialVideo from "./EditorialVideo";
import ServiceLinks from "./ServiceLinks";

const actionStyle = "brand-primary inline-flex rounded-xl border px-6 py-3 text-sm";
const organization = { "@id": `${SITE_URL}/#organization` };
const currencyFormat = (price: number, currency: string) => new Intl.NumberFormat("ro-RO", { style: "currency", currency }).format(price);

function absolute(path: string) {
  return new URL(path, SITE_URL).href;
}

async function shareImage(entry: EditorialEntry) {
  const dedicated = imageUrl(entry.ogImage, 1200, true);
  const video = entry.video ?? entry.previewVideo;
  const newsCover = entry._type === "news" && imageUrl(entry.mainImage);
  if (!dedicated && !newsCover && video) {
    const poster = imageUrl(video.poster) ? video.poster : video.autoPoster;
    const override = imageUrl(poster, 1200, true);
    if (override) return {
      url: absolute(override),
      ...(poster?.asset ? { width: 1200, height: 630 } : {}),
      alt: poster?.alt ?? video.title ?? entry.title,
    };
    const preview = await resolveVideoPreview(video, entry.mainImage);
    if (preview?.thumbnail) {
      return { ...preview.thumbnail, url: absolute(preview.thumbnail.url), alt: video.title ?? entry.title };
    }
  }
  const image = dedicated ? entry.ogImage : entry.mainImage;
  const src = dedicated ?? imageUrl(image, 1200, true);
  return {
    url: absolute(src ?? defaultImage),
    ...(src && image?.localUrl ? { width: 1600, height: 1000 } : { width: 1200, height: 630 }),
    alt: image?.alt ?? entry.title,
  };
}

export async function editorialMetadata(type: EditorialType, slug: string): Promise<Metadata> {
  const entry = await getEntry(type, slug);
  if (!entry) notFound();
  const title = entry.seoTitle || entry.title;
  const description = entry.seoDescription || entry.description;
  const url = absolute(editorialPath(type, slug));
  const image = await shareImage(entry);
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: {
      title, description, url, images: [image], siteName: SITE.brand, locale: "ro_RO",
      ...(type === "news" ? { type: "article", publishedTime: entry.publishedAt, modifiedTime: entry.modifiedAt } : { type: "website" }),
    },
    twitter: { card: "summary_large_image", title, description, images: [{ url: image.url, alt: image.alt }] },
    other: { "og:image:secure_url": image.url, "og:image:type": "image/jpeg" },
  };
}

async function videoSchema(video: Video, fallback?: EditorialImage) {
  if (!video.title || !video.description || !video.uploadDate) return;
  const preview = await resolveVideoPreview(video, fallback);
  if (!preview) return;
  const thumbnail = preview.thumbnail?.url ?? imageUrl(fallback);
  if (!thumbnail) return;
  const { src, embed } = preview;
  return {
    "@type": "VideoObject",
    name: video.title,
    description: video.description,
    uploadDate: video.uploadDate,
    thumbnailUrl: [absolute(thumbnail)],
    ...(src ? { contentUrl: absolute(src) } : { embedUrl: embed }),
    publisher: organization,
  };
}

async function structuredData(entry: EditorialEntry, url: string, state: ReturnType<typeof offerState>) {
  const { title, description, publishedAt, modifiedAt } = entry;
  const image = (await shareImage(entry)).url;
  const offer = entry._type === "offer" && state === "active" && entry.price != null && entry.currency ? {
    "@type": "Offer", name: title, description, url, image,
    price: entry.price, priceCurrency: entry.currency, seller: organization,
    validFrom: entry.validFrom, validThrough: entry.validUntil,
    itemOffered: { "@type": "Service", name: title, provider: organization },
  } : undefined;
  const article = entry._type === "news" ? {
    "@type": "Article", headline: title, description, image,
    datePublished: publishedAt, dateModified: modifiedAt,
    author: organization, publisher: organization, mainEntityOfPage: url, inLanguage: "ro-RO",
  } : undefined;
  const videos = (await Promise.all([
    ...(entry.video ? [videoSchema(entry.video, entry.mainImage)] : []),
    ...(entry.body ?? []).filter((block) => block._type === "editorialVideo")
      .map((block) => videoSchema(block as Video)),
  ])).filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "WebPage", "@id": `${url}#webpage`, url, name: title, description, inLanguage: "ro-RO",
    publisher: organization, isPartOf: { "@id": `${SITE_URL}/#website` },
    datePublished: publishedAt, dateModified: modifiedAt,
    mainEntity: article ?? offer,
    video: videos.length ? videos : undefined,
  };
}

function ContentImage({ image, wide = false }: { image: EditorialImage; wide?: boolean }) {
  const src = imageUrl(image);
  if (!src) return null;
  return <div className="relative aspect-video overflow-hidden rounded-xl bg-black/30">
    <Image src={src} alt={image.alt ?? ""} fill className="object-contain" sizes={wide ? "(max-width: 1024px) 100vw, 960px" : "(max-width: 768px) 100vw, 480px"} />
  </div>;
}

async function ContentVideo({ video, entry }: { video: Video; entry: EditorialEntry }) {
  const preview = await resolveEntryVideo(entry, video);
  if (!preview) return null;
  return <EditorialVideo key={preview.src ?? preview.embed} title={video.title || entry.title}
    news={entry._type === "news"} coverAlt={video === newsCoverVideo(entry) ? entry.mainImage?.alt : undefined}
    poster={preview.poster} src={preview.src} embed={preview.embed} ratio={preview.ratio} />;
}

function richText(entry: EditorialEntry): PortableTextComponents {
  return {
    types: {
      editorialImage: ({ value }) => <ContentImage image={value} wide />,
      editorialVideo: ({ value }) => <ContentVideo video={value} entry={entry} />,
    },
    block: {
      h1: ({ children }) => <h2 className="text-2xl font-semibold">{children}</h2>,
      h2: ({ children }) => <h2 className="text-xl font-semibold">{children}</h2>,
      h3: ({ children }) => <h3 className="text-lg font-semibold">{children}</h3>,
      blockquote: ({ children }) => <blockquote className="border-l-2 border-brand pl-4">{children}</blockquote>,
    },
    list: {
      bullet: ({ children }) => <ul className="list-disc space-y-1 pl-6">{children}</ul>,
      number: ({ children }) => <ol className="list-decimal space-y-1 pl-6">{children}</ol>,
    },
    marks: {
      link: ({ value, children }) => {
        const href = value?.href;
        return safeEditorialLink(href) ? <a href={href} className="text-brand underline">{children}</a> : <>{children}</>;
      },
    },
  };
}

export default async function EditorialDetail({ type, slug }: { type: EditorialType; slug: string }) {
  if (type === "offer") await connection();
  const entry = await getEntry(type, slug);
  if (!entry) notFound();
  const url = absolute(editorialPath(type, slug));
  const state = offerState(entry);
  const legacyNews = type === "news" && slug === "din-2017";
  const coverVideo = newsCoverVideo(entry);
  const data = await structuredData(entry, url, state);

  return <main className="relative min-h-screen text-white">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
    <article className="relative z-10 mx-auto max-w-6xl px-8 pt-32 pb-12 md:px-10 md:pt-36">
      {entry.publishedAt && <time dateTime={entry.publishedAt} className="text-xs tracking-widest text-zinc-300/75">{entry.publishedAt.slice(0, 10)}</time>}
      <h1 className="mt-2 text-2xl font-medium md:text-3xl">{entry.title}</h1>
      <p className="mt-3 max-w-3xl text-zinc-300">{entry.description}</p>
      {type === "offer" && state !== "active" && <p className="mt-4 rounded-xl border border-brand/30 bg-brand/10 p-4">
        {state === "expired" ? "Această ofertă a expirat." : state === "upcoming" ? "Această ofertă urmează să intre în vigoare." : "Această ofertă este momentan inactivă."}
      </p>}
      {type === "offer" && entry.currency && (entry.price != null || entry.previousPrice != null) && <p className="mt-4 flex flex-wrap items-baseline gap-3">
        {entry.price != null && <span className="text-xl text-brand">{currencyFormat(entry.price, entry.currency)}</span>}
        {entry.previousPrice != null && <del className="text-zinc-400">{currencyFormat(entry.previousPrice, entry.currency)}</del>}
      </p>}
      <div className="mt-8 space-y-6">
        {entry.mainImage && !coverVideo && <ContentImage image={entry.mainImage} wide />}
        {entry.video && <ContentVideo video={entry.video} entry={entry} />}
        {!!entry.body?.length && <div className="max-w-3xl space-y-4 leading-relaxed text-zinc-200">
          <PortableText value={entry.body} components={richText(entry)} />
        </div>}
        {!!entry.highlights?.length && <ul className="list-disc space-y-1 pl-6 text-zinc-200">
          {entry.highlights.map((item, index) => <li key={index}>{item}</li>)}
        </ul>}
        {!!entry.gallery?.length && <div className="grid gap-4 md:grid-cols-2">
          {entry.gallery.map((image, index) => <ContentImage key={image._key ?? index} image={image} />)}
        </div>}
      </div>
      <ServiceLinks services={entry.serviceLinks} />
      <div className="my-8 flex flex-wrap gap-3">
        {type === "offer" && state === "active" && <Link className={actionStyle} href={`/cere-oferta?oferta=${encodeURIComponent(slug)}`}>Solicită oferta</Link>}
        {entry.links?.filter(({ href }) => safeEditorialLink(href)).map(({ _key, label, href }) =>
          <a key={_key ?? href} className={actionStyle} href={href}>{label}</a>,
        )}
        <Link className="self-center text-sm text-zinc-300 hover:text-white" href={legacyNews ? "/#noutati" : `/${sections[type].path}`}>← {sections[type].title}</Link>
      </div>
      <EditorialShare url={url} title={entry.title} />
    </article>
  </main>;
}
