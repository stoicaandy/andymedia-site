import { createReadStream } from "node:fs";
import { access } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { createClient } from "@sanity/client";
import { loadEnvConfig } from "@next/env";
import { legacyServices, serviceId } from "../app/data/services";
import { legacyPortfolio } from "../sanity/portfolio-legacy";
import type { ServicePhoto } from "../sanity/service-types";

const portfolioAssociations: Record<string, string> = {
  "Sonorizare profesională – sistem PA": "sonorizare",
  "Lumini de scenă": "lumini",
  "Ecrane LED": "led",
  "Scenotehnică": "scena",
  "Regie tehnică": "productie-tehnica",
  "Regie de sunet": "mixaj",
};
const associations: Record<string, string[]> = {
  "legacy-news-din-2017": ["productie-tehnica"],
  "legacy-offer-oferta1": ["lumini"],
  "legacy-offer-oferta2": ["conferinte", "sonorizare", "led", "lumini", "mixaj"],
  "legacy-offer-oferta3": ["sonorizare", "lumini", "truss"],
  ...Object.fromEntries(legacyPortfolio.map((project) => [project._id,
    [...new Set((project.services ?? []).map((label) => {
      if (!portfolioAssociations[label]) throw Error(`Map the original service label: ${label}`);
      return portfolioAssociations[label];
    }))],
  ])),
};

async function main() {
  for (const service of legacyServices) {
    for (const image of [service.image, ...(service.gallery ?? [])]) {
      if (image?.localUrl) await access(resolve("public", `.${image.localUrl}`));
    }
    console.log(`/servicii#${service.anchor}`);
  }
  if (!process.argv.includes("--write-drafts")) return;
  loadEnvConfig(process.cwd());
  const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
  const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || "production";
  const token = process.env.SANITY_MIGRATION_TOKEN || (process.env.SANITY_BASE_PATH ? process.env.SANITY_AUTH_TOKEN : undefined);
  if (!token || !projectId || !process.argv.includes(`--project=${projectId}`)) {
    throw Error("Confirm the project with --project and use an authenticated CLI session or SANITY_MIGRATION_TOKEN.");
  }
  const client = createClient({ projectId, dataset, token, useCdn: false, perspective: "raw", apiVersion: "2025-02-19" });
  const services = await client.fetch<{ _id: string; slug: string }[]>('*[_type == "service"]{_id,"slug":slug.current}');
  const assets = new Map<string, string>();
  async function upload(image: ServicePhoto, index?: number) {
    const { localUrl, ...fields } = image;
    if (!localUrl) throw Error("Missing image source");
    let ref = assets.get(localUrl);
    if (!ref) {
      ref = (await client.assets.upload("image", createReadStream(resolve("public", `.${localUrl}`)), {
        filename: basename(localUrl),
      }))._id;
      assets.set(localUrl, ref);
    }
    return { ...fields, _type: "editorialImage", ...(index != null ? { _key: `photo-${index}` } : {}), asset: { _type: "reference", _ref: ref } };
  }

  const serviceTx = client.transaction();
  let newServices = 0;
  for (const { id, anchor, image, gallery, actions, ...fields } of legacyServices) {
    const draftId = `drafts.${id}`;
    if (services.some((service) => service.slug === anchor && ![draftId, id].includes(service._id))) {
      throw Error(`Another service already occupies #${anchor}`);
    }
    if (services.some((service) => [draftId, id].includes(service._id))) continue;
    serviceTx.createIfNotExists({
      ...fields, _id: draftId, _type: "service", slug: { _type: "slug", current: anchor },
      image: image ? await upload(image) : undefined,
      gallery: gallery ? await Promise.all(gallery.map(upload)) : undefined,
      actions: actions?.map((action, index) => ({ ...action, _key: `action-${index}`, _type: "serviceAction" })),
    });
    newServices++;
  }
  if (newServices) await serviceTx.commit({ visibility: "sync" });

  const keys = Object.keys(associations);
  const documents = await client.fetch<({ _id: string; _type: string; _rev: string; serviceRefs?: unknown[] } & Record<string, unknown>)[]>(
    '*[_id in $ids]', { ids: keys.flatMap((id) => [id, `drafts.${id}`]) },
  );
  const associationTx = client.transaction();
  let linked = 0;
  for (const [id, anchors] of Object.entries(associations)) {
    const draftId = `drafts.${id}`;
    const draft = documents.find((doc) => doc._id === draftId);
    const doc = draft ?? documents.find((doc) => doc._id === id);
    if (!doc) { console.log(`Source not found: ${id}`); continue; }
    if (doc.serviceRefs) { console.log(`Existing associations preserved: ${id}`); continue; }
    const serviceRefs = anchors.map((anchor) => ({ _type: "reference", _key: anchor, _ref: serviceId(anchor), _weak: true }));
    if (draft) {
      associationTx.patch(draftId, (patch) => patch.ifRevisionId(draft._rev).setIfMissing({ serviceRefs }));
    } else {
      const { _id, _rev, _createdAt, _updatedAt, ...fields } = doc;
      void _id; void _rev; void _createdAt; void _updatedAt;
      associationTx.createIfNotExists({ ...fields, _id: draftId, _type: doc._type, serviceRefs });
    }
    linked++;
  }
  if (linked) await associationTx.commit({ visibility: "sync" });
  console.log(`Created ${newServices} service drafts and staged ${linked} association drafts.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Migration failed.");
  process.exitCode = 1;
});
