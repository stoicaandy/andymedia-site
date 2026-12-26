import { inspectMp4, videoUploadLimit } from "@/sanity/media-upload";
import { fileAddress } from "@/sanity/video-source";
import { randomUUID } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createClient } from "@sanity/client";
import { apiVersion, dataset, projectId } from "@/sanity/env";
import type { EditorialDocument } from "./editorial-seed";

export function localEditorialPath() {
  return process.env.NODE_ENV === "development" && process.env.ANDYMEDIA_LOCAL_EDITORIAL === "1" &&
    process.env.EQUIPMENT_CATALOG_FILE ? resolve(process.env.EQUIPMENT_CATALOG_FILE) : null;
}

export function productionEditor() {
  return process.env.VERCEL_ENV === "production" && projectId === "h1hfty3l" &&
    dataset === "production" && !process.env.ANDYMEDIA_STAGE && !!process.env.ANDYMEDIA_SANITY_EDITOR_TOKEN;
}

export function stagedEditorialClient() {
  const token = process.env.ANDYMEDIA_SANITY_EDITOR_TOKEN;
  const isolated=process.env.ANDYMEDIA_STAGE==="isolated" && projectId!=="h1hfty3l" &&
    process.env.EQUIPMENT_SYNC_DATASET==="andymedia-pro-dev";
  return projectId && token && (productionEditor() || ((isolated||process.env.NODE_ENV === "development") && dataset === "andymedia-pro-dev"))
    ? createClient({ projectId, dataset, apiVersion, perspective: "raw", useCdn: false, token })
    : null;
}

export function editorialWritable() {
  return Boolean(localEditorialPath() || stagedEditorialClient());
}

export async function videoLibrary() {
  const client = stagedEditorialClient();
  if (!client) return [];
  return client.fetch<{ id: string; url: string; name: string }[]>(
    '*[_type=="sanity.fileAsset" && mimeType=="video/mp4" && size <= $limit] | order(_createdAt desc){"id":_id,url,"name":coalesce(originalFilename,_id)}',
    { limit: videoUploadLimit }, { cache: "no-store" },
  );
}

// Only fetch verified project CDN addresses, never an editor-provided external URL.
export async function prepareVideoFiles(form: FormData) {
  const selected = new Set(Array.from(form.entries()).flatMap(([key, url]) =>
    /^video\d*Asset$/.test(key) && typeof url === "string" && url ? [url] : []));
  const files = new Map<string,string>();
  if (!selected.size) return files;
  const assets = await videoLibrary();
  for (const url of selected) {
    const asset = assets.find(item => item.url === url && fileAddress(item.id) === url);
    if (!asset) throw Error("video");
    const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20000) });
    const size = Number(response.headers.get("content-length"));
    if (!response.ok || !size || size > videoUploadLimit) throw Error("video");
    await inspectMp4(await response.blob()).catch(() => { throw Error("video"); });
    files.set(url, asset.id);
  }
  return files;
}

export function draftConflict(draft?: EditorialDocument, original?: EditorialDocument) {
  return !!draft && draft.proSourceRevision !== (original?._rev === "legacy" ? "" : original?._rev ?? "");
}

export async function readLocalEditorial() {
  const path = localEditorialPath();
  if (!path) throw new Error("Local editorial store is unavailable");
  return JSON.parse((await readFile(path, "utf8")).replace(/^\uFEFF/, "")) as EditorialDocument[];
}

export async function listEditable(type: string) {
  if (localEditorialPath()) return (await readLocalEditorial()).filter((doc) => doc._type === type);
  const remote = await stagedEditorialClient()?.fetch<EditorialDocument[]>('*[_type==$type && !(_id in path("versions.**"))]', { type }, { cache: "no-store" }) ?? [];
  if (!productionEditor() || !["partner","sitePage"].includes(type)) return remote;
  const { legacyDocuments } = await import("./website-defaults");
  return [...remote,...legacyDocuments(type).filter(doc=>!remote.some(r=>r._id===doc._id))];
}

let localWrites: Promise<unknown> = Promise.resolve();

export async function changeEditorial(
  type: string, id: string, revision: string, publish: boolean,
  merge: (current: EditorialDocument | undefined, all: EditorialDocument[]) => Record<string, unknown>,
) {
  const path = localEditorialPath();
  if (path) {
    const operation = localWrites.then(async () => {
      const all = await readLocalEditorial();
      const draft = all.find((doc) => doc._id === "drafts." + id);
      const original = all.find((doc) => doc._id === id);
      if (draftConflict(draft, original)) throw Error("conflict");
      const current = draft ?? original;
      if (current && current._type !== type || (current?._rev ?? "") !== revision) throw new Error("conflict");
      const patch = merge(current, all.filter((doc) => doc._type === type));
      const target = publish ? id : `drafts.${id}`;
      const documents = all.filter((doc) => doc._id !== target && (!publish || doc._id !== `drafts.${id}`));
      const document: EditorialDocument = { ...current, ...patch, _id: target, _type: type, _rev: randomUUID(), _updatedAt: new Date().toISOString() };
      if (publish) delete document.proSourceRevision;
      else document.proSourceRevision = original?._rev ?? "";
      documents.push(document);
      const tmp = `${path}.${randomUUID()}.tmp`;
      await writeFile(tmp, JSON.stringify(documents, null, 2), "utf8");
      await rename(tmp, path);
    });
    localWrites = operation.catch(() => undefined);
    return operation;
  }
  const client = stagedEditorialClient();
  if (!client) throw new Error("store");
  const records = await listEditable(type);
  const draft = records.find((doc) => doc._id === `drafts.${id}`);
  const original = records.find((doc) => doc._id === id);
  const current = draft ?? original;
  if ((current?._rev ?? "") !== revision) throw new Error("conflict");
  if (!current && !/^[0-9a-f-]{36}$/.test(id) && type!=="sitePage" && !/^rapid-[0-9a-f-]{36}$/.test(id)) throw new Error("invalid");
  const changes = merge(current, records);
  const clean = Object.fromEntries(Object.entries({ ...current, ...changes }).filter(([key]) => !key.startsWith("_")));
  const target = publish ? id : `drafts.${id}`;
  const persisted = original?._rev==="legacy" ? undefined : original;
  if (draftConflict(draft, original)) throw Error("conflict");
  if (!publish) clean.proSourceRevision = draft?.proSourceRevision ?? persisted?._rev ?? "";
  else delete clean.proSourceRevision;
  const base = publish ? persisted : draft;
  const transaction = client.transaction();
  if (draft && publish && draft._rev) transaction.patch(draft._id, (patch) => patch.ifRevisionId(draft._rev!).set({ title: draft.title }));
  if (base?._rev) transaction.patch(target, (patch) => {
    const guarded = patch.ifRevisionId(base._rev!).set(clean);
    return publish ? guarded.unset(["proSourceRevision"]) : guarded;
  });
  else transaction.create({ ...clean, _id: target, _type: type });
  if (draft && publish) transaction.delete(draft._id);
  await transaction.commit({ visibility: "sync" }).catch(error => {
    if (error.statusCode === 409) throw Error("conflict");
    throw error;
  });
}
