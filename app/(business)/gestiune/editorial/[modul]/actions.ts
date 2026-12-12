"use server";

import { editPhoto } from "@/sanity/photo-framing";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireBusinessAdmin } from "@/lib/business/server";
import { editorialModules } from "@/lib/business/platform";
import { changeEditorial, listEditable, localEditorialPath } from "@/lib/business/editorial-store";
import { readInventorySnapshot, canSyncInventory } from "@/lib/business/inventory";
import { parseDecimal } from "@/lib/business/money";
import type { EquipmentIntake } from "@/lib/business/database";
import { saveEditorialPhoto } from "@/lib/business/editorial-photos";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const textFields = ["manufacturer", "model", "subcategory", "notes", "city", "location", "seoTitle", "seoDescription", "navLabel", "since", "youtubeEmbed", "eventDate", "publishedAt", "validFrom", "validUntil"] as const;
const booleanFields = ["showStock", "hideLegacyImage", "exclusive", "collaborated", "showOnHome", "pinned", "featured"] as const;
const partnerFields = ["website", "facebook", "instagram", "youtube", "spotify", "tiktok", "contact"];

function readIntake(form: FormData): EquipmentIntake {
  const amount = (name: string) => {
    const raw = String(form.get(name) ?? "").trim();
    const bani = raw ? parseDecimal(raw, 2, 1000000000) : null;
    if (raw && bani === null) throw new Error("invalid");
    return bani;
  };
  const date = String(form.get("purchaseDate") || "");
  const units = String(form.get("physicalUnits") || "").split(/\r?\n/).filter(line => line.trim()).map(line => {
    const [number, serial, extra] = line.split("|").map(value => value.trim());
    if (!number || number.length > 100 || (serial?.length ?? 0) > 150 || extra !== undefined) throw new Error("invalid");
    return { number, serial: serial || null };
  });
  const rate = amount("standardRate");
  const activate = form.has("activateRate");
  if ((activate && rate === null) || units.length > 500 ||
      (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date))) throw new Error("invalid");
  return { purchase_date: date || null, purchase_bani: amount("purchaseBani"), units, rate_bani: rate, activate };
}

export async function saveEditorial(form: FormData) {
  const db = await requireBusinessAdmin(true);
  const read = (key: string) => String(form.get(key) ?? "").trim();
  const section = editorialModules.find(({ key }) => key === read("module"));
  const id = read("id");
  if (!section || !/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,105}$/.test(id) || /^(drafts|versions)\./.test(id)) redirect("/gestiune");
  const next = `/gestiune/editorial/${section.key}`;
  const where = `${next}?id=${encodeURIComponent(id)}`;
  const publish = read("operation") === "publish";
  let state = publish ? "publicat" : "ciorna";
  try {
    const intake = section.type === "equipment" ? readIntake(form) : null;
    const upload = form.get("editorialPhoto");
    const alt = read("photoAlt") || [read("title"), read("city"), "ANDYmedia"].filter(Boolean).join(" · ").slice(0,200);
    const focalX = Number(read("photoX") || "50") / 100;
    const focalY = Number(read("photoY") || "50") / 100;
    const types = ["equipment","partner","service","news","offer","portfolio"];
    const profilePhoto = section.key === "despre-noi";
    const uploaded = (types.includes(section.type) || profilePhoto) && upload instanceof File && upload.size
      ? await saveEditorialPhoto(upload,read("slug") || section.key,alt,focalX,focalY) : null;
    const categories = section.type === "equipment" ? await listEditable("equipmentCategory") : [];
    const services = section.type === "equipment" || section.type === "news" || section.type === "offer" || section.type === "portfolio"
      ? await listEditable("service") : [];
    await changeEditorial(section.type, id, read("revision"), publish, (current, all) => {
      const title = read("title");
      const description = read("description");
      const other = all.filter((doc) => doc._id.replace(/^drafts\./, "") !== id);
      let slug = read("slug");
      if (!slug && ["partner","news","portfolio"].includes(section.type)) {
        const base=title.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g,"-")
          .slice(0,74).replace(/^-|-$/g,"");
        slug=base || (section.type==="partner"?"artist":"eveniment");
        if (slug==="admin" || other.some(doc=>(doc.slug as {current?:string}|undefined)?.current===slug)) slug+="-"+id.slice(0,8).toLowerCase();
      }
      if (!title || title.length > 200 || description.length > 6000) throw new Error("invalid");
      const result: Record<string, unknown> = { title, archived: form.has("archived") };
      if (section.type !== "equipmentCategory") result.description = description;
      if (section.type === "sitePage") {
        if (id !== `site-page-${section.key}`) throw new Error("invalid");
        result.key = section.key;
      } else if (section.type !== "equipmentCategory") {
        if (!slugPattern.test(slug) || slug.length > 96 || slug === "admin" ||
            other.some((doc) => (doc.slug as { current?: string } | undefined)?.current === slug)) throw new Error("invalid");
        result.slug = { _type: "slug", current: slug };
      }
      for (const key of textFields) if (form.has(key)) {
        if (read(key).length > 1600) throw new Error("invalid");
        result[key] = read(key);
      }
      for (const key of booleanFields) if (form.has(`field-${key}`)) result[key] = form.has(key);
      const numerics = section.type === "offer" ? ["priority","price","previousPrice"]
        : ["equipment","service"].includes(section.type) ? ["order"] : ["priority"];
      for (const key of numerics) if (form.has(key) && read(key)) {
        const value = Number(read(key));
        if (!Number.isFinite(value) || value < 0 || value > 1000000000) throw new Error("invalid");
        result[key] = value;
      }
      if (section.type === "equipment") {
        const nr = Number(read("inventoryNumber"));
        const quantity = Number(read("stockQuantity"));
        const unit = read("stockUnit");
        const category = read("categoryId");
        if (!Number.isSafeInteger(nr) || nr < 1 || nr > 2147483647 || (nr === 28 || nr === 29) ||
            (current?.inventoryNumber != null && current.inventoryNumber !== nr) ||
            other.some((doc) => doc.inventoryNumber === nr) || !read("stockQuantity") || !Number.isFinite(quantity) ||
            quantity < 0 || quantity > 99999999 || !["piece","square-metre","linear-metre"].includes(unit) ||
            (unit === "piece" && !Number.isInteger(quantity))) throw new Error("invalid");
        if (!category || !categories.some((doc) => doc._id === category && doc.archived !== true)) throw new Error("invalid");
        Object.assign(result, { inventoryNumber: nr, stockQuantity: quantity, stockUnit: unit,
          category: { _type: "reference", _ref: category } });
      }
      if (form.has("serviceSelection")) {
        const selectable = new Set(services.filter((doc) => !doc._id.startsWith("drafts.") && !doc.archived).map((doc) => doc._id));
        const chosen = [...new Set(form.getAll("serviceRefs").map(String))];
        if (chosen.some((value) => !selectable.has(value))) throw new Error("invalid");
        const visible = new Set(selectable);
        const previous = Array.isArray(current?.serviceRefs) ? current.serviceRefs.filter((item) => !visible.has(item._ref)) : [];
        result.serviceRefs = [...previous, ...chosen.map((value) => ({ _key: value, _type: "reference", _ref: value, _weak: true }))];
      }
      if (section.type === "partner") {
        const category = read("partnerCategory");
        if (!["Trupe exclusive", "Trupe colaborări", "DJ", "Foto-Video", "Artiști", "Servicii", "Booking"].includes(category)) throw new Error("invalid");
        Object.assign(result, { category,
          tags: read("tags").split(",").map((tag) => tag.trim()).filter(Boolean),
          links: Object.fromEntries(partnerFields.flatMap((key) => {
            const value = read(`link-${key}`);
            if (!value) return [];
            if (!/^(https?:\/\/|mailto:|tel:)/i.test(value) || value.length > 1000) throw new Error("invalid");
            return [[key, value]];
          })) });
      }
      if ((types.includes(section.type) || profilePhoto) && form.has("photoAlt")) {
        const remove = form.has("removeEditorialPhoto");
        const mediaKey = section.type === "partner" || profilePhoto ? "photo" : section.type === "service" ? "image" : "mainImage";
        if (section.type === "equipment") {
          const gallery = Array.isArray(current?.gallery) ? current.gallery : [];
          const [cover,...rest] = gallery;
          const previous = cover ?? (current?.legacyImageUrl ? { localUrl: current.legacyImageUrl } : null);
          const image = uploaded || (previous ? editPhoto(previous,alt,focalX,focalY) : null);
          if (remove || uploaded) result.hideLegacyImage = true;
          if (image || remove) result.gallery = [...(remove || !image ? [] : [{ ...image, _type:"editorialImage", _key:cover?._key ?? "pro-cover" }]),...rest];
        } else {
          const old = current?.[mediaKey];
          if (remove) {
            result[mediaKey] = null;
            if (section.type === "partner") result.image = "";
          } else if (uploaded) result[mediaKey] = uploaded;
          else if (old && typeof old === "object") result[mediaKey] = editPhoto(old,alt,focalX,focalY);
        }
      }
      if (section.type === "offer") {
        if (!["active","inactive","expired"].includes(read("offerStatus")) || !["RON","EUR","USD"].includes(read("currency"))) throw new Error("invalid");
        Object.assign(result, { offerStatus: read("offerStatus"), currency: read("currency") || "RON",
          highlights: read("highlights").split(/\r?\n/).map((line) => line.trim()).filter(Boolean) });
      }
      if (form.has("articleText") && read("articleText")) {
        const value = read("articleText");
        if (value.length > 15000) throw new Error("invalid");
        const currentBody = Array.isArray(current?.body) ? current.body : [];
        result.body = [...currentBody.filter((item) => item._key !== "platform-body"), {
          _type: "block", _key: "platform-body", style: "normal", markDefs: [],
          children: [{ _key: "platform-text", _type: "span", text: value, marks: [] }],
        }];
      }
      return result;
    });
    if (intake) {
      const staged = await db.rpc("business_equipment_intake", { p_sanity_id: id, p_data: intake });
      if (staged.error) state = "achizitie";
    }
    if (publish && ["equipment","equipmentCategory"].includes(section.type)) {
      try {
        if (!canSyncInventory()) throw new Error("sync");
        const snapshot = await readInventorySnapshot();
        const review=await db.rpc("business_sync_review",{p_data:{...snapshot,mode:"review"}});
        // Only a new model from this exact publication can be imported without a second review.
        const items=review.data?.diff;
        if(!items||review.data?.issue||items.some(item=>item.id!==id||item.action!=="new")) throw Error("review");
        const result=await db.rpc("business_sync_review",{p_data:{...snapshot,mode:"apply",verified:true,fingerprint:review.data?.fingerprint}});
        if (result.error||result.data?.issue) state = "nesincronizat";
        else if (intake && state !== "achizitie") {
          const applied = await db.rpc("business_equipment_apply_intake", { p_sanity_id: id });
          if (applied.error || !applied.data) state = "achizitie";
        }
      } catch { state = "nesincronizat"; }
    }
    if (publish) revalidatePath(section.publicPath);
  } catch (reason) { state = reason instanceof Error && reason.message === "conflict" ? "conflict" : "invalid"; }
  revalidatePath(next);
  const suffix = localEditorialPath() || state !== "publicat" ? state : "test-publicat";
  redirect(`${where}&stare=${suffix}`);
}
