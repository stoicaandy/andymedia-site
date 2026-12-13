import { readFile, stat } from "node:fs/promises";
import { createClient } from "@sanity/client";
import { apiVersion, projectId } from "@/sanity/env";
import { isEquipmentPreview } from "@/sanity/equipment-content";
import type { SyncItem } from "./database";

const query = `*[_type == "equipment" && !(_id in path("drafts.**")) && !(_id in path("versions.**"))] {
  "sanity_id":_id, "inventory_number":inventoryNumber, title, "category":category->title,
  "stock_quantity":stockQuantity, "stock_unit":stockUnit, "archived":select(proVisibility=="hidden"=>false,coalesce(archived,false)),
  "source_updated_at":select(category->_updatedAt > _updatedAt => category->_updatedAt, _updatedAt)
}`;

export function canSyncInventory() {
  return isEquipmentPreview() || Boolean(projectId && process.env.EQUIPMENT_SYNC_DATASET);
}

export async function readInventorySnapshot() {
  const observedAt = new Date().toISOString();
  if (isEquipmentPreview()) {
    const file = process.env.EQUIPMENT_CATALOG_FILE!;
    const [raw, metadata, { evaluate, parse }] = await Promise.all([
      readFile(file, "utf8"), stat(file), import("groq-js"),
    ]);
    const input: unknown = JSON.parse(raw.replace(/^\uFEFF/, ""));
    if (!Array.isArray(input)) throw new Error("Invalid catalog fixture");
    const published = input.filter((entry) => typeof entry?._id === "string" &&
      !entry._id.startsWith("drafts.") && !entry._id.startsWith("versions."));
    const result = await evaluate(parse(query), { dataset: published });
    const items = (await result.get() as SyncItem[]).map((item) => ({
      ...item, source_updated_at: item.source_updated_at ?? metadata.mtime.toISOString(),
    }));
    return { items, observedAt, source: "local/andymedia-pro-dev" };
  }

  const syncDataset = process.env.EQUIPMENT_SYNC_DATASET;
  if (!projectId || !syncDataset) throw new Error("Sanity sync source is unconfigured");
  if (process.env.NODE_ENV === "development" && syncDataset === "production") {
    throw new Error("Development sync requires a test dataset");
  }
  const client = createClient({ projectId, dataset: syncDataset, apiVersion, token: process.env.ANDYMEDIA_STAGE==="isolated"?process.env.SANITY_API_READ_TOKEN:undefined, useCdn: false, perspective: "published" });
  const items = await client.fetch<SyncItem[]>(query, {}, { cache: "no-store", signal: AbortSignal.timeout(15000) });
  return { items, observedAt, source: `${projectId}/${syncDataset}` };
}
