"use server";

import { mediaPatch } from "@/lib/business/editorial-media";
import type { EditorialImage } from "@/sanity/content-types";
import { copyFields } from "@/sanity/page-copy";
import { editPhoto } from "@/sanity/photo-framing";
import { redirect } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import { requireBusinessAdmin } from "@/lib/business/server";
import { editorialModules } from "@/lib/business/platform";
import { prepareVideoFiles, productionEditor, changeEditorial, listEditable, localEditorialPath } from "@/lib/business/editorial-store";
import { readInventorySnapshot, canSyncInventory } from "@/lib/business/inventory";
import { parseDecimal } from "@/lib/business/money";
import type { EquipmentIntake } from "@/lib/business/database";
import { saveEditorialPhoto } from "@/lib/business/editorial-photos";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const textFields = ["manufacturer", "model", "subcategory", "notes", "city", "location", "seoTitle", "seoDescription", "navLabel", "since", "eventDate", "publishedAt", "validFrom", "validUntil"] as const;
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
  const visibility=read("visibility")||(form.has("archived")?"archive":"visible");
  let state = publish ? "publicat" : "ciorna";
  try {
    if(!["visible","hidden","archive","trash"].includes(visibility)||
      (visibility==="trash"&&!form.has("confirmTrash")))throw Error("invalid");
    if(productionEditor()&&section.type==="equipment"&&Number(read("inventoryNumber"))<=51 &&
      id!=="equipment-legacy-"+Number(read("inventoryNumber")))throw Error("reserved");
    if(publish&&section.type==="equipment"&&visibility==="visible"){
      const model=await db.from("business_inventory").select("asset_public,sanity_id").eq("inventory_number",Number(read("inventoryNumber"))).maybeSingle();
      if(model.error||model.data&&(model.data.asset_public===false||model.data.sanity_id!==id))throw Error("conflict");
    }
    const fields=section.type==="equipment"?readIntake(form):null;
    const intake=fields&&(fields.purchase_bani!=null||fields.purchase_date||fields.rate_bani!=null||fields.units.length)?fields:null;
    const upload = form.get("editorialPhoto");
    const alt = read("photoAlt") || [read("title"), read("city"), "ANDYmedia"].filter(Boolean).join(" · ").slice(0,200);
    const focalX = Number(read("photoX") || "50") / 100;
    const focalY = Number(read("photoY") || "50") / 100;
    const types = ["equipment","partner","service","news","offer","portfolio"];
    const profilePhoto = section.key === "despre-noi";
    const uploaded = (types.includes(section.type) || profilePhoto) && upload instanceof File && upload.size
      ? await saveEditorialPhoto(upload,read("slug") || section.key,alt,focalX,focalY) : null;
    const files = await prepareVideoFiles(form);
    const posters = new Map<number, EditorialImage>();
    if (types.includes(section.type)) {
      for (const [name, file] of form.entries()) {
        const match = name.match(/^video(\d*)Poster$/);
        if (!match || !(file instanceof File) || !file.size) continue;
        const label = read("video" + match[1] + "Title") || read("title") || "ANDYmedia";
        posters.set(Number(match[1]), await saveEditorialPhoto(file, read("slug") || section.key, label.slice(0,200), .5, .5));
      }
    }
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
      const result: Record<string, unknown> = { title, archived: visibility!=="visible", proVisibility:visibility };
      if (section.type !== "equipmentCategory") result.description = description;
      if (section.type === "sitePage") {
        if (id !== `site-page-${section.key}`) throw new Error("invalid");
        result.key = section.key;
        const copy={...(current?.copy as Record<string,string>)};
        for(const [key,text] of Object.entries(copyFields(section.key))){
          if(!form.has(key))continue;
          if(read(key).length>3500)throw Error("invalid");
          if(!read(key)||read(key)===text)delete copy[key];
          else copy[key]=read(key);
        }
        if(Object.keys(copy).length||current?.copy)result.copy=copy;
        if(section.key==="contact"){
          const phone=read("phoneE164").replace(/[ ()-]/g,"");
          if(!/^\+[1-9]\d{7,14}$/.test(phone)||!/^[-+0-9 ().]{7,30}$/.test(read("phoneNational"))||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(read("email")))throw Error("invalid");
          Object.assign(result,{phoneE164:phone,phoneNational:read("phoneNational"),email:read("email")});
          for(const key of ["facebook","instagram","tiktok","youtube"]){
            const url=read(key);
            if(url&&(url.length>500||new URL(url).protocol!=="https:"))throw Error("invalid");
            result[key]=url;
          }
        }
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
        const prior = Array.isArray(current?.serviceRefs) ? current.serviceRefs : [];
        const selected = prior.filter(item => visible.has(item._ref));
        if (selected.length !== chosen.length || selected.some(item => !chosen.includes(item._ref))) {
          result.serviceRefs = [...previous, ...chosen.map(value => selected.find(item => item._ref === value) ??
            { _key: value, _type: "reference", _ref: value, _weak: true })];
        } else if (section.type === "equipment" && current?.serviceRefs === undefined) {
          result.serviceRefs = chosen.map(value => ({ _key: value, _type: "reference", _ref: value, _weak: true }));
        }
      }
      if (section.type === "partner") {
        if (form.has("field-preferred")) result.preferred = form.has("preferred");
        const category = read("partnerCategory");
        if (!["Trupe exclusive", "Trupe colaborări", "DJ", "Foto-Video", "Artiști", "Servicii", "Booking"].includes(category)) throw new Error("invalid");
        Object.assign(result, { category,
          tags: read("tags").split(",").map((tag) => tag.trim()).filter(Boolean),
          links: Object.fromEntries(partnerFields.flatMap((key) => {
            let value = read(`link-${key}`);
            if(key==="contact" && /^\+?[0-9 ()-]{7,22}$/.test(value)) value="tel:"+value.replace(/[ ()-]/g,"");
            if(key==="contact" && !value.includes(":") && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) value="mailto:"+value;
            if(key==="contact" && /^(?:\/(?!\/)|#)/.test(value))return [[key,value]];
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
      Object.assign(result, mediaPatch(section.type, current, form, { files, posters }));
      if (section.type === "offer") {
        if (!["active","inactive","expired"].includes(read("offerStatus")) || !["RON","EUR","USD"].includes(read("currency"))) throw new Error("invalid");
        Object.assign(result, { offerStatus: read("offerStatus"), currency: read("currency") || "RON",
          highlights: read("highlights").split(/\r?\n/).map((line) => line.trim()).filter(Boolean) });
      }
      if (form.has("articleText") && read("articleText")) {
        const value = read("articleText");
        if (value.length > 15000) throw new Error("invalid");
        const currentBody = Array.isArray(result.body) ? result.body : Array.isArray(current?.body) ? current.body : [];
        const existing = currentBody.find(item => item._key === "platform-body");
        if (value !== existing?.children?.[0]?.text) result.body = [...currentBody.filter((item) => item._key !== "platform-body"), {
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
        // A photo or description edit advances the revision without changing inventory.
        const items=review.data?.diff;
        if(!items||review.data?.issue||items.some(item=>{
          if(item.id!==id) return true;
          if(item.action==="new") return false;
          return item.action!=="update" || !item.before || !item.after ||
            JSON.stringify(item.before)!==JSON.stringify(item.after);
        })) throw Error("review");
        const result=await db.rpc("business_sync_review",{p_data:{...snapshot,mode:"apply",verified:true,fingerprint:review.data?.fingerprint}});
        if (result.error||result.data?.issue) state = "nesincronizat";
        else if (intake && state !== "achizitie") {
          const applied = await db.rpc("business_equipment_apply_intake", { p_sanity_id: id });
          if (applied.error || !applied.data) state = "achizitie";
        }
      } catch { state = "nesincronizat"; }
    }
    if (publish) {
      updateTag("sanity-editorial");
      if(section.key==="contact") revalidatePath("/","layout");
      else revalidatePath(section.publicPath);
      if (section.type === "news" || section.type === "offer") {
        revalidatePath("/");
        revalidatePath(section.publicPath + "/[slug]", "page");
      }
    }
  } catch (reason) { state = reason instanceof Error && ["conflict","reserved","video","links"].includes(reason.message) ? reason.message : "invalid"; }
  revalidatePath(next);
  const suffix = productionEditor() || localEditorialPath() || state !== "publicat" ? state : "test-publicat";
  redirect(`${where}&stare=${suffix}`);
}
