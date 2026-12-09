import { createReadStream } from "node:fs";
import { access } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { loadEnvConfig } from "@next/env";
import { createClient } from "@sanity/client";
import { legacyEntries } from "../sanity/legacy";
import { editorialPath, slugPattern } from "../sanity/editorial";
import type { EditorialImage } from "../sanity/content-types";

async function main() {
  const writeDrafts = process.argv.includes("--write-drafts");
  const routes = new Set<string>();
  for (const entry of legacyEntries) {
    const path = editorialPath(entry._type, entry.slug);
    if (entry._id.includes(".")) throw new Error(`Published Sanity IDs must be public root IDs: ${path}`);
    if (!slugPattern.test(entry.slug) || routes.has(path) || !entry.mainImage?.localUrl) {
      throw new Error(`Invalid legacy record: ${path}`);
    }
    routes.add(path);
    await access(resolve("public", `.${entry.mainImage.localUrl}`));
    if (entry.video?.mp4Url?.startsWith("/")) await access(resolve("public", `.${entry.video.mp4Url}`));
    console.log(path, entry.mainImage.localUrl, entry.video?.mp4Url ?? "");
  }
  console.log(`Inventory verified: ${routes.size} entries.`);
  if (!writeDrafts) return;

  loadEnvConfig(process.cwd());
  const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
  const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || "production";
  const token = process.env.SANITY_MIGRATION_TOKEN ||
    (process.env.SANITY_BASE_PATH ? process.env.SANITY_AUTH_TOKEN : undefined);
  if (!projectId || !token) throw new Error("Set the ANDYmedia project ID and SANITY_MIGRATION_TOKEN, or use Sanity CLI with --with-user-token.");
  if (!process.argv.includes(`--project=${projectId}`)) {
    throw new Error("Confirm the destination with --project=<ANDYmedia project ID>.");
  }
  const client = createClient({ projectId, dataset, token, useCdn: false, perspective: "raw", apiVersion: "2025-02-19" });
  const existing = await client.fetch<{ _id: string; _type: string; slug: string }[]>(
    '*[_type in ["news", "offer"]]{_id, _type, "slug": slug.current}',
  );
  const transaction = client.transaction();
  const assets = new Map<string, string>();
  async function upload(image: EditorialImage) {
    const localUrl = image.localUrl!;
    let ref = assets.get(localUrl);
    if (!ref) {
      const asset = await client.assets.upload("image", createReadStream(resolve("public", `.${localUrl}`)), {
        filename: basename(localUrl),
      });
      ref = asset._id;
      assets.set(localUrl, ref);
    }
    return { _type: "editorialImage", alt: image.alt, asset: { _type: "reference", _ref: ref } };
  }

  const pending = legacyEntries.filter((entry) => {
    const ids = [entry._id, `drafts.${entry._id}`];
    if (existing.some((item) => item._type === entry._type && item.slug === entry.slug && !ids.includes(item._id))) {
      throw new Error(`Slug already used by another document: ${editorialPath(entry._type, entry.slug)}`);
    }
    return !existing.some((item) => ids.includes(item._id));
  });
  for (const entry of pending) {
    const { _id, slug, mainImage, ogImage, video, ...fields } = entry;
    transaction.createIfNotExists({
      ...fields,
      _id: `drafts.${_id}`,
      slug: { _type: "slug", current: slug },
      mainImage: mainImage ? await upload(mainImage) : undefined,
      ogImage: ogImage ? await upload(ogImage) : undefined,
      video: video ? {
        _type: "editorialVideo", mp4Url: video.mp4Url,
        poster: video.poster ? await upload(video.poster) : undefined,
      } : undefined,
    });
  }
  if (pending.length) await transaction.commit({ visibility: "sync" });
  const ids = legacyEntries.flatMap(({ _id }) => [_id, `drafts.${_id}`]);
  const verified = await client.fetch<{ _id: string; image: string | null }[]>(
    '*[_id in $ids]{_id, "image": mainImage.asset->url}', { ids },
  );
  for (const entry of legacyEntries) {
    if (!verified.some((record) => [entry._id, `drafts.${entry._id}`].includes(record._id) && record.image)) {
      throw new Error(`Missing migrated record or image: ${entry._id}`);
    }
  }
  console.log(`Verified ${legacyEntries.length} records and image references; created ${pending.length} drafts.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Migration failed.");
  process.exitCode = 1;
});
