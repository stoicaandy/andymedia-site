import { PortableText, type PortableTextComponents } from "@portabletext/react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import EditorialShare from "@/app/components/EditorialShare";
import EditorialVideo from "@/app/components/EditorialVideo";
import PortfolioGallery, { type PortfolioGalleryItem } from "@/app/components/PortfolioGallery";
import ServiceLinks from "@/app/components/ServiceLinks";
import { getPortfolioEquipment } from "@/sanity/equipment-content";
import { SITE, SITE_URL } from "@/app/data/site";
import { safeEditorialLink } from "@/sanity/editorial";
import { defaultImage, imageUrl } from "@/sanity/images";
import { getPortfolioProject } from "@/sanity/portfolio-content";
import { portfolioPhoto, portfolioVideoPreview, projectCover, projectLocation } from "@/sanity/portfolio-present";
import { portfolioPath, type PortfolioProject, type PortfolioVideo } from "@/sanity/portfolio-types";

type Props = { params: Promise<{ slug: string }> };
const organization = { "@id": `${SITE_URL}/#organization` };
const linkStyle = "inline-flex rounded-md border border-white/15 bg-white/5 px-4 py-3 text-sm hover:border-brand/50";
const absolute = (path: string) => new URL(path, SITE_URL).href;

async function load(params: Props["params"]) {
  const project = await getPortfolioProject((await params).slug);
  if (!project) notFound();
  return project;
}

function sharingImage(project: PortfolioProject) {
  const cover = projectCover(project);
  const image = project.ogImage?.asset ? project.ogImage : cover;
  const url = image?.asset && imageUrl(image, 1200, true);
  const local = !url && image?.localUrl;
  return {
    url: absolute(url || (local ? `${portfolioPath}/${project.slug}/imagine-sociala` : defaultImage)),
    width: 1200, height: 630, alt: image?.alt ?? project.title,
    type: local ? "image/png" : "image/jpeg",
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = await load(params);
  const title = project.seoTitle || project.title;
  const description = project.seoDescription || project.description;
  const url = absolute(`${portfolioPath}/${project.slug}`);
  const image = sharingImage(project);
  return {
    title, description, alternates: { canonical: url },
    openGraph: { type: "article", title, description, url, images: [image], locale: "ro_RO", siteName: SITE.brand, modifiedTime: project.modifiedAt },
    twitter: { card: "summary_large_image", title, description, images: [image] },
    other: { "og:image:secure_url": image.url, "og:image:type": image.type },
  };
}

async function InlineVideo({ project, video }: { project: PortfolioProject; video: PortfolioVideo }) {
  const preview = await portfolioVideoPreview(video, project);
  return preview ? <EditorialVideo title={video.title || project.title} {...preview} /> : null;
}

function richText(project: PortfolioProject): PortableTextComponents {
  return {
    types: {
      editorialImage: ({ value }) => {
        const src = imageUrl(value);
        return src ? <div className="relative aspect-video overflow-hidden rounded-xl bg-black">
          <Image src={src} alt={value.alt ?? ""} fill sizes="(max-width: 768px) 100vw, 720px" className="object-contain" />
        </div> : null;
      },
      portfolioVideo: ({ value }) => <InlineVideo project={project} video={value} />,
    },
    list: {
      bullet: ({ children }) => <ul className="list-disc space-y-1 pl-6">{children}</ul>,
      number: ({ children }) => <ol className="list-decimal space-y-1 pl-6">{children}</ol>,
    },
    marks: {
      link: ({ value, children }) => safeEditorialLink(value?.href)
        ? <a href={value.href} className="text-brand underline">{children}</a> : <>{children}</>,
    },
  };
}

function ProjectList({ title, values }: { title: string; values?: string[] }) {
  if (!values?.length) return null;
  return <section>
    <h2 className="font-medium text-white">{title}</h2>
    <ul className="mt-2 list-disc space-y-1 pl-5 text-zinc-300">{values.map((value, index) => <li key={index}>{value}</li>)}</ul>
  </section>;
}

export default async function ProjectPage({ params }: Props) {
  const project = await load(params);
  const relatedEquipment = await getPortfolioEquipment(project.equipmentRefIds);
  const url = absolute(`${portfolioPath}/${project.slug}`);
  const cover = projectCover(project);
  const location = projectLocation(project);
  const gallery = (await Promise.all((project.media ?? []).map(async (item): Promise<PortfolioGalleryItem | undefined> => {
    if (item._type === "editorialImage") return imageUrl(item) ? { kind: "photo", ...portfolioPhoto(item) } : undefined;
    const preview = await portfolioVideoPreview(item, project);
    return preview && { kind: "video", key: item._key, title: item.title || project.title, ...preview };
  }))).filter((item): item is PortfolioGalleryItem => !!item);
  const videos = [
    ...(project.media ?? []).filter((item): item is PortfolioVideo => item._type === "portfolioVideo"),
    ...(project.body ?? []).filter((item) => item._type === "portfolioVideo").map((item) => item as PortfolioVideo),
  ];
  const videoSchema = (await Promise.all(videos.map(async (video) => {
    if (!video.title || !video.description || !video.uploadDate) return;
    const preview = await portfolioVideoPreview(video, project);
    const thumbnail = preview?.thumbnail?.url ?? imageUrl(cover);
    if (!preview || !thumbnail) return;
    return {
      "@type": "VideoObject", name: video.title, description: video.description, uploadDate: video.uploadDate,
      thumbnailUrl: [absolute(thumbnail)], publisher: organization,
      ...(preview.src ? { contentUrl: absolute(preview.src) } : { embedUrl: preview.embed }),
    };
  }))).filter(Boolean);
  const schema = {
    "@context": "https://schema.org", "@type": "Article", "@id": `${url}#article`,
    url, mainEntityOfPage: url, headline: project.title, description: project.description,
    image: sharingImage(project).url, dateModified: project.modifiedAt,
    inLanguage: "ro-RO", author: organization, publisher: organization,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    contentLocation: location ? { "@type": "Place", name: location } : undefined,
    mentions: [...(project.artists ?? []), ...(project.collaborators ?? [])].map((name) => ({ "@type": "Thing", name })),
    video: videoSchema.length ? videoSchema : undefined,
  };

  return <main className="relative min-h-screen text-white">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
    <article className="relative z-10 mx-auto max-w-6xl px-8 pt-28 pb-14 md:px-10 md:pt-36">
      <Link className="text-sm text-zinc-300 hover:text-white" href={portfolioPath}>← Portofoliu</Link>
      <h1 className="mt-3 text-3xl font-medium md:text-4xl">{project.title}</h1>
      <div className="mt-3 flex flex-wrap gap-3 text-sm text-zinc-300">
        {project.eventDate && <time dateTime={project.eventDate}>{project.eventDate}</time>}
        {location && <span>{location}</span>}
        {project.category && <span>{project.category}</span>}
      </div>
      <p className="mt-5 max-w-3xl leading-relaxed text-zinc-200">{project.description}</p>
      {project.mainImage && imageUrl(project.mainImage) && <div className="relative mt-8 aspect-video overflow-hidden rounded-xl bg-black">
        <Image src={imageUrl(project.mainImage)!} alt={project.mainImage.alt ?? project.title} fill sizes="(max-width: 768px) 100vw, 960px" className="object-contain" />
      </div>}
      <div className="mt-7 grid gap-5 text-sm md:grid-cols-2">
        <ProjectList title="Artiști" values={project.artists} />
        <ProjectList title="Parteneri și colaboratori" values={project.collaborators} />
        <ProjectList title="Detalii din fișa tehnică" values={project.services} />
        {relatedEquipment.length > 0 ? <section>
          <h2 className="font-medium text-zinc-200">Echipamente</h2>
          <ul className="mt-2 space-y-1 text-zinc-300">
            {(project.equipment ?? []).filter((name) => !relatedEquipment.some((item) => item.name === name))
              .map((name) => <li key={name}>{name}</li>)}
            {relatedEquipment.map(({ nr, name, detailSlug, photos }) => <li key={nr}>
              {detailSlug || photos.length > 0
                ? <Link href={detailSlug ? `/echipamente/${detailSlug}` : `/echipamente#img-${nr}`}
                  className="underline underline-offset-4 hover:text-brand focus-visible:text-brand">{name}</Link>
                : name}
            </li>)}
          </ul>
        </section> : <ProjectList title="Echipamente" values={project.equipment} />}
      </div>
      <ServiceLinks variant="portfolio" services={project.serviceLinks} />
      {!!project.body?.length && <div className="mt-8 max-w-3xl space-y-4 leading-relaxed text-zinc-200">
        <PortableText value={project.body} components={richText(project)} />
      </div>}
      {!!gallery.length && <section className="mt-8" aria-labelledby="gallery-title">
        <h2 id="gallery-title" className="mb-4 text-xl font-medium">Galerie foto-video</h2>
        <PortfolioGallery items={gallery} />
      </section>}
      <div className="my-8 flex flex-wrap gap-3">
        <Link href="/cere-oferta" className="rounded-md brand-primary px-4 py-3 text-sm font-medium text-black hover:bg-brand">Cere ofertă</Link>
        <Link href="/servicii" className={linkStyle}>Servicii</Link>
      </div>
      <EditorialShare url={url} title={project.title} />
    </article>
  </main>;
}
