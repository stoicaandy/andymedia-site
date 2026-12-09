import { createReadStream } from "node:fs";
import { access } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { loadEnvConfig } from "@next/env";
import { createClient } from "@sanity/client";
import { legacyPortfolio } from "../sanity/portfolio-legacy";
import { apiVersion } from "../sanity/env";
import type { PortfolioPhoto } from "../sanity/portfolio-types";

async function main() {
  for (const project of legacyPortfolio) {
    for (const media of project.media ?? []) {
      const local = media._type === "editorialImage" ? media.localUrl : media.mp4Url;
      if (local?.startsWith("/")) await access(resolve("public", `.${local}`));
    }
    console.log(`/portofoliu/${project.slug}: ${project.media?.length} media items`);
  }
  if (!process.argv.includes("--write-drafts")) return;
  loadEnvConfig(process.cwd());
  const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
  const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || "production";
  const token = process.env.SANITY_MIGRATION_TOKEN || (process.env.SANITY_BASE_PATH ? process.env.SANITY_AUTH_TOKEN : undefined);
  if (!projectId || !token || !process.argv.includes(`--project=${projectId}`)) {
    throw Error("Confirm the project with --project and use an authenticated CLI session or SANITY_MIGRATION_TOKEN.");
  }
  const client = createClient({ projectId, dataset, token, apiVersion, perspective: "raw", useCdn: false });
  const existing = await client.fetch<{ _id: string; slug: string }[]>('*[_type == "portfolio"]{_id,"slug":slug.current}');
  const tx = client.transaction();
  let created = 0;
  for (const project of legacyPortfolio) {
    const { _id, slug, media, ...fields } = project;
    const draftId = `drafts.${_id}`;
    if (existing.some((entry) => entry.slug === slug && ![draftId, _id].includes(entry._id))) {
      throw Error(`Another document already uses ${slug}`);
    }
    if (existing.some((entry) => [draftId, _id].includes(entry._id))) continue;
    const assets = [];
    for (const item of media ?? []) {
      if (item._type === "portfolioVideo") {
        assets.push(item);
      } else {
        const { localUrl, ...photo } = item as PortfolioPhoto;
        if (!localUrl) throw Error(`Missing source image for ${slug}`);
        const asset = await client.assets.upload("image", createReadStream(resolve("public", `.${localUrl}`)), {
          filename: basename(localUrl),
        });
        assets.push({ ...photo, asset: { _type: "reference", _ref: asset._id } });
      }
    }
    tx.createIfNotExists({ ...fields, _type: "portfolio", _id: draftId, slug: { _type: "slug", current: slug }, media: assets });
    created++;
  }
  if (created) await tx.commit({ visibility: "sync" });
  const verified = await client.fetch<{ _id: string; slug: string; photos: number; clips: number }[]>(
    '*[_type == "portfolio" && _id in $ids]{_id,"slug":slug.current,"photos":count(media[_type=="editorialImage" && defined(asset->url)]),"clips":count(media[_type=="portfolioVideo" && (defined(mp4Url) || defined(embedUrl) || defined(file.asset))])}',
    { ids: legacyPortfolio.flatMap(({ _id }) => [_id, `drafts.${_id}`]) },
  );
  for (const project of legacyPortfolio) {
    const match = verified.find((record) => record.slug === project.slug);
    if (match?.photos !== project.media?.filter((item) => item._type === "editorialImage").length ||
        match?.clips !== project.media?.filter((item) => item._type === "portfolioVideo").length) {
      throw Error(`Verify photos and clips for ${project.slug}`);
    }
  }
  console.log(`Verified ${legacyPortfolio.length} projects; created ${created} drafts.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Migration failed.");
  process.exitCode = 1;
});
