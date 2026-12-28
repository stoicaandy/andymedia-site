import PartnerPreview from "./PartnerPreview";
import {copyFields} from "@/sanity/page-copy";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { editorialModules } from "@/lib/business/platform";
import { SITE } from "@/app/data/site";
import { draftConflict, videoLibrary, productionEditor, editorialWritable, listEditable, localEditorialPath } from "@/lib/business/editorial-store";
import { requireBusinessAdmin } from "@/lib/business/server";
import type { EditorialDocument } from "@/lib/business/editorial-seed";
import type { EquipmentIntake } from "@/lib/business/database";
import { Check, field, fields, Label, Notes, panel, primary, secondary, TextField } from "../../ui";
import { saveEditorial } from "./actions";
import MediaField from "./MediaField";
import VideoFields, { AssociatedLinks } from "./VideoFields";
import { videoAddress, videoSlots, videoSource } from "@/sanity/video-source";
import { imageUrl } from "@/sanity/images";
import type { EditorialImage } from "@/sanity/content-types";

type Module = typeof editorialModules[number];
const partnerCategories = ["Trupe exclusive", "Trupe colaborări", "DJ", "Foto-Video", "Artiști", "Servicii", "Booking"];
const title = (doc?: EditorialDocument) => typeof doc?.title === "string" ? doc.title : "";
const str = (doc: EditorialDocument | undefined, key: string) => {
  const value = doc?.[key];
  return typeof value === "number" || typeof value === "string" ? String(value) : "";
};
const refs = (value: unknown) => Array.isArray(value) ? value.map((item) => item?._ref as string) : [];
const cleanId = (id: string) => id.replace(/^drafts\./, "");

function Toggle({ doc, name, label }: { doc?: EditorialDocument; name: string; label: string }) {
  return <><input type="hidden" name={`field-${name}`} value="1" /><Check name={name} title={label} checked={doc?.[name] === true} /></>;
}

function EditForm({ module, doc, id, categories, services, intake, initial, assets, blocked }: {
  assets: Awaited<ReturnType<typeof videoLibrary>>; blocked: boolean;
  module: Module; doc?: EditorialDocument; id: string; categories: EditorialDocument[]; services: EditorialDocument[];
  intake?: EquipmentIntake | null;
  initial?:{title:string;description:string;day:string;location:string};
}) {
  const type = module.type;
  const clips = videoSlots(type, doc).map(({ label, video }) => {
    const url = videoAddress(video);
    return {
      label, address: videoSource(url)?.address ?? url, existing: !!video,
      title: video?.title, description: video?.description, customPoster: !!video?.poster,
      poster: imageUrl(video?.poster ?? video?.autoPoster ?? doc?.mainImage as EditorialImage)?.replace(/^\/echipamente\/foto\//, "/gestiune/editorial/foto/"),
    };
  });
  const photo = (type === "equipment" && Array.isArray(doc?.gallery) ? doc.gallery[0] :
    type === "partner" || module.key === "despre-noi" ? doc?.photo : type === "service" ? doc?.image : doc?.mainImage) as EditorialImage | undefined;
  const source = imageUrl(photo)?.replace(/^\/echipamente\/foto\//,"/gestiune/editorial/foto/") ||
    (type === "partner" ? str(doc,"image") : str(doc,"legacyImageUrl")) || undefined;
  const body = Array.isArray(doc?.body) ? doc.body.find((item) => item._key === "platform-body") : undefined;
  const mainFields = ["news","portfolio","offer","service"].includes(type);
  const showServices = ["news","portfolio","offer","equipment"].includes(type);
  const selected = doc?.serviceRefs !== undefined ? refs(doc.serviceRefs)
    : type === "equipment" ? services.filter((service) => Array.isArray(service.equipmentNumbers) &&
      service.equipmentNumbers.includes(doc?.inventoryNumber)).map((service) => service._id) : [];
  return <form action={saveEditorial} className={`${panel} grid gap-4`}>
    <input type="hidden" name="module" value={module.key} /><input type="hidden" name="id" value={id} />
    <input type="hidden" name="revision" value={doc?._rev ?? ""} />
    {doc && <details className="rounded-xl border border-brand/40 p-4" open={doc._id.startsWith("drafts.")}>
      <summary className="cursor-pointer">Previzualizare · ultima versiune salvată</summary>
      {source && <div role="img" aria-label={title(doc)} className="my-3 aspect-video rounded-lg bg-cover" style={{backgroundImage:"url("+JSON.stringify(source)+")",backgroundPosition:((photo?.hotspot?.x??.5)*100)+"% "+((photo?.hotspot?.y??.5)*100)+"%"}}/>}
      <h2 className="text-xl">{title(doc)}</h2><p className="whitespace-pre-line">{str(doc,"description")}</p>
      <p className="whitespace-pre-line">{body?.children?.[0]?.text}</p>
      {type==="partner"&&<p className="break-all">{str(doc,"category")} · {str(doc,"city")} · {(doc.links as Record<string,string>)?.contact}</p>}
    </details>}
    {module.key==="contact"?<>
      <input type="hidden" name="title" value="Contact"/>
      {([["phoneE164","Telefon internațional (+40…)"],["phoneNational","Telefon afișat"],["email","E-mail"],["facebook","Facebook"],["instagram","Instagram"],["tiktok","TikTok"],["youtube","YouTube"]] as const).map(([key,label])=>
        <TextField key={key} name={key} title={label} value={typeof doc?.[key]==="string"?str(doc,key):SITE[key]} required={["phoneE164","phoneNational","email"].includes(key)} max={500}/>)}
    </>:<>
    <div className={fields}>
      <TextField name="title" title={type === "partner" ? "Nume" : "Titlu"} value={doc?title(doc):initial?.title} max={200} required />
      {type !== "sitePage" && type !== "equipmentCategory" && type !== "partner" && <TextField name="slug" title="Adresă (slug)"
        value={(doc?.slug as { current?: string })?.current} max={96} required={!(["news","portfolio"] as string[]).includes(type)} />}
    </div>
    {type !== "equipmentCategory" && <Notes name="description" title={type === "sitePage" ? "Text introductiv" : "Descriere"} value={doc?str(doc,"description"):initial?.description} max={6000} />}
    </>}
    {type==="sitePage"&&module.key!=="contact"&&<>
      <details className="rounded-xl border border-white/15 p-4"><summary className="cursor-pointer">Textele paginii · în ordinea afișării</summary>
        <div className="mt-4 grid gap-4">{Object.entries(copyFields(module.key)).map(([key,text],index)=>
          <Notes key={key} name={key} title={String(index+1)+" · "+text.slice(0,50)} value={(doc?.copy as Record<string,string>)?.[key]??text} max={3500}/>)}</div>
      </details>
      <TextField name="seoTitle" title="Titlu SEO personalizat" value={str(doc,"seoTitle")} max={160}/>
      <TextField name="seoDescription" title="Descriere SEO personalizată" value={str(doc,"seoDescription")} max={360}/>
    </>}
    {type === "equipment" && <>
      <div className={fields}>
        {doc?.inventoryNumber != null ? <Label title="Număr de inventar">
          <input name="inventoryNumber" className={field} value={str(doc,"inventoryNumber")} readOnly />
        </Label> : <TextField name="inventoryNumber" title="Număr de inventar" type="number" required />}
        <Label title="Categorie"><select className={field} name="categoryId" defaultValue={(doc?.category as { _ref?: string })?._ref ?? ""} required>
          <option value="">Alege categoria</option>{categories.map((category) => <option value={category._id} key={category._id}>{title(category)}</option>)}
        </select></Label>
        <Label title="Cantitate totală"><input className={field} name="stockQuantity" type="number" step="0.001" min="0" defaultValue={str(doc,"stockQuantity")} required /></Label>
        <Label title="Unitate stoc"><select className={field} name="stockUnit" defaultValue={str(doc,"stockUnit") || "piece"}>
          <option value="piece">Bucată</option><option value="square-metre">m²</option><option value="linear-metre">m</option>
        </select></Label>
        <TextField name="manufacturer" title="Producător" value={str(doc,"manufacturer")} max={150} />
        <TextField name="model" title="Model" value={str(doc,"model")} max={150} />
        <TextField name="order" title="Ordine pe site" type="number" value={str(doc,"order")} />
        <Toggle doc={doc} name="showStock" label="Afișează stocul publicabil" />
      </div>
      <Notes name="notes" title="Mențiuni tehnice publicabile" value={str(doc,"notes")} max={1600} />

    </>}
    {type === "equipment" && <details className="rounded-xl border border-white/10 p-4">
      <summary className="cursor-pointer">Achiziție și tarif standard · date private</summary>
      <div className={fields}>
        <TextField name="purchaseDate" title="Data achiziției" type="date" value={intake?.purchase_date ?? undefined} />
        <TextField name="purchaseBani" title="Preț achiziție (RON)" value={intake?.purchase_bani != null ? (intake.purchase_bani / 100).toFixed(2) : undefined} />
        <TextField name="standardRate" title="Tarif de închiriere / 24 h (RON)" value={intake?.rate_bani != null ? (intake.rate_bani / 100).toFixed(2) : undefined} />
        <Check name="activateRate" title="Confirm activarea tarifului introdus" checked={intake?.activate === true} />
      </div>
      <Notes name="physicalUnits" title="Unități fizice, un rând pentru fiecare: inventar | serie opțională"
        value={(intake?.units ?? []).map(unit => unit.number + (unit.serial ? " | " + unit.serial : "")).join("\n")} max={20000} />
    </details>}
    {mainFields && <>
      <div className={fields}>
        <TextField name="seoTitle" title="Titlu SEO" value={str(doc, "seoTitle")} max={160} />
        <TextField name="seoDescription" title="Descriere SEO" value={str(doc, "seoDescription")} max={360} />
        {type === "portfolio" && <>
          <TextField name="eventDate" title="Data evenimentului (AAAA-LL sau AAAA-LL-ZZ)" value={doc?str(doc,"eventDate"):initial?.day} />
          <TextField name="city" title="Localitate" value={str(doc,"city")} />
          <TextField name="location" title="Locație" value={doc?str(doc,"location"):initial?.location} />
          <Toggle doc={doc} name="featured" label="Proiect evidențiat" />
        </>}
        {type === "service" && <>
          <TextField name="navLabel" title="Etichetă navigare" value={str(doc,"navLabel")} />
          <TextField name="order" title="Ordine pe site" type="number" value={str(doc,"order")} />
        </>}
        {(type === "news" || type === "offer") && <>
          <TextField name="publishedAt" title="Data publicării (ISO)" value={str(doc,"publishedAt")} />
          <TextField name="priority" title="Prioritate" type="number" value={str(doc,"priority")} />
          <Toggle doc={doc} name="showOnHome" label="Afișează pe pagina principală" />
          <Toggle doc={doc} name="pinned" label="Fixat în partea de sus" />
        </>}
      </div>
      <Notes name="articleText" title="Text editorial suplimentar" value={body?.children?.[0]?.text} max={15000} />
    </>}
    {type === "offer" && <>
      <div className={fields}>
        <Label title="Stare promoție"><select className={field} name="offerStatus" defaultValue={str(doc,"offerStatus") || "active"}>
          <option value="active">Activă</option><option value="inactive">Inactivă</option><option value="expired">Expirată</option>
        </select></Label>
        <Label title="Monedă"><select name="currency" defaultValue={str(doc,"currency") || "RON"} className={field}>
          <option>RON</option><option>EUR</option><option>USD</option>
        </select></Label>
        <TextField name="price" title="Preț public promoțional" value={str(doc,"price")} />
        <TextField name="previousPrice" title="Preț public anterior" value={str(doc,"previousPrice")} />
        <TextField name="validFrom" title="Început valabilitate (ISO)" value={str(doc,"validFrom")} />
        <TextField name="validUntil" title="Sfârșit valabilitate (ISO)" value={str(doc,"validUntil")} />
      </div>
      <Notes name="highlights" title="Puncte cheie, câte unul pe rând" value={Array.isArray(doc?.highlights) ? doc.highlights.join("\n") : ""} />
    </>}
    {type === "partner" && <>
      <MediaField source={source} alt={photo?.alt ?? title(doc)} hotspot={photo?.hotspot} />
      <Label title="Categorie"><select name="partnerCategory" className={field} defaultValue={str(doc,"category") || "Artiști"}>
        {partnerCategories.map((category) => <option key={category}>{category}</option>)}
      </select></Label>
      <details className="rounded-xl border border-white/10 p-3"><summary className="cursor-pointer">Detalii și linkuri</summary>
      <div className={fields+" mt-3"}>
      <TextField name="slug" title="Adresă (generată automat dacă rămâne goală)" value={(doc?.slug as {current?:string})?.current} max={96} />
      <TextField name="city" title="Localitate" value={str(doc,"city")} />
      <Label title="Ordine">
        <input className={field} name="priority" type="number" inputMode="decimal" step="any"
          min={0} max={1_000_000_000} defaultValue={str(doc,"priority")} />
      </Label>
      <TextField name="since" title="Colaborare din" value={str(doc,"since")} />
      <TextField name="tags" title="Etichete separate prin virgulă" value={Array.isArray(doc?.tags) ? doc.tags.join(", ") : ""} />
      {["website","facebook","instagram","youtube","spotify","tiktok","contact"].map((key) => <TextField key={key}
        name={`link-${key}`} title={key==="contact"?"Contact · link WhatsApp, telefon, e-mail sau URL":key} value={(doc?.links as Record<string,string> | undefined)?.[key]} />)}
      <input type="hidden" name="field-preferred" value="1" />
      <Check name="preferred" title="ANDYmedia Preferred" checked={typeof doc?.preferred === "boolean" ? doc.preferred : Number(doc?.priority) > 0 && Number(doc?.priority) <= 10} />
      <Toggle doc={doc} name="exclusive" label="Partener exclusiv" />
      <Toggle doc={doc} name="collaborated" label="Colaborare confirmată" />
      </div></details>
      <PartnerPreview key={id + doc?._rev} />
    </>}
    {showServices && services.length > 0 && <details className="rounded-xl border border-white/10 p-3">
      <summary className="cursor-pointer">Servicii asociate</summary>
      <input type="hidden" name="serviceSelection" value="1" />
      <div className="mt-2 grid gap-1 sm:grid-cols-2">{services.map((service) => <label key={service._id} className="flex min-h-11 items-center gap-2 text-sm text-zinc-300">
        <input type="checkbox" className="accent-brand" name="serviceRefs" value={service._id} defaultChecked={selected.includes(service._id)} />
        {title(service)}
      </label>)}</div>
    </details>}
    {(["equipment","service","news","offer","portfolio"].includes(type) || module.key === "despre-noi") &&
      <MediaField source={source} alt={photo?.alt ?? title(doc)} hotspot={photo?.hotspot} />}
    {clips.length > 0 && <VideoFields clips={clips} assets={assets} />}
    {(type === "news" || type === "offer") && <AssociatedLinks initial={Array.isArray(doc?.links) ? doc.links : []} />}
    {type==="equipment"&&<p>Numerele 1–51 sunt rezervate catalogului istoric. Încarcă numai imagini publicabile. Pentru bunuri interne folosește Achiziții și logistică.</p>}
    <Label title="Stare la publicare"><select name="visibility" className={field} defaultValue={doc?.archived===true?str(doc,"proVisibility")||"archive":"visible"}>
      <option value="visible">Vizibil</option>
      <option value="hidden">{type==="sitePage"?"Folosește temporar conținutul original":"Ascuns"}</option>
      <option value="archive">Arhivat</option>
      <option value="trash">Mută în coș</option>
    </select></Label>
    <details className="text-sm text-zinc-300"><summary className="cursor-pointer">Eliminare controlată și restaurare</summary>
      <p>Mutarea în coș este reversibilă. Pentru restaurare alege Vizibil și publică. Pagina de bază revine la textele originale dacă retragi modificările.</p>
      <Check name="confirmTrash" title="Confirm mutarea în coș" />
    </details>
    {blocked ? <p role="alert" className="text-brand">Ciorna aparține Studio sau pornește de la o revizie diferită. Verifică și rezolvă ciorna în <Link className="underline" href="/admin">Sanity Studio</Link> înainte de a salva în PRO.</p> :
    <div className="flex flex-wrap gap-2">
      <button type="submit" name="operation" value="draft" className={secondary}>Salvează ciorna</button>
      <button type="submit" name="operation" value="publish" className={primary}>{localEditorialPath() ? "Aplică în previzualizarea locală" : productionEditor() ? "Publică pe website" : "Publică în datasetul de test"}</button>
    </div>}
  </form>;
}

export default async function EditorialModulePage({ params, searchParams }: {
  params: Promise<{ modul: string }>; searchParams: Promise<{ id?: string; stare?: string; q?: string; eveniment?:string }>;
}) {
  const db = await requireBusinessAdmin();
  const key = (await params).modul;
  const selected = editorialModules.find((item) => item.key === key);
  if (!selected) notFound();
  const path = `/gestiune/editorial/${selected.key}`;
  const input = await searchParams;
  const records = await listEditable(selected.type);
  const list = [...new Map(records.sort((a,b) => Number(a._id.startsWith("drafts.")) - Number(b._id.startsWith("drafts.")))
    .map((doc) => [cleanId(doc._id), doc])).values()];
  const pageId = `site-page-${selected.key}`;
  const current = list.find((doc) => cleanId(doc._id) === (selected.type === "sitePage" ? pageId : input.id));
  const id = selected.type === "sitePage" ? pageId : current ? cleanId(current._id) : randomUUID();
  const editable = editorialWritable();
  const editing = editable && (selected.type === "sitePage" || current || input.id === "nou");
  const project=!current&&editing&&input.eveniment&&["news","portfolio"].includes(selected.type)
    ? (await db.rpc("business_production",{p_operation:"list",p_data:{}})).data?.projects.find(item=>item.id===input.eveniment) : undefined;
  const day=project?.event_day??(project?.starts?new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Bucharest",dateStyle:"short"}).format(new Date(project.starts)):"");
  const initial=project?{title:project.title.slice(0,200),day,location:project.location,description:selected.type==="news"
    ? [day&&new Intl.DateTimeFormat("ro-RO",{timeZone:"Europe/Bucharest",dateStyle:"long"}).format(new Date(day)),project.location].filter(Boolean).join(" · ") : ""}:undefined;
  const categories = editing && selected.type === "equipment" ? await listEditable("equipmentCategory") : [];
  const services = editing && ["equipment","news","portfolio","offer"].includes(selected.type) ? await listEditable("service") : [];
  const published = (documents: EditorialDocument[]) => documents.filter((doc) => !doc._id.startsWith("drafts.") && doc.archived !== true);
  const term = typeof input.q === "string" ? input.q.trim().toLocaleLowerCase("ro") : "";
  const shown = list.filter((doc) => !term || `${str(doc,"inventoryNumber")} ${title(doc)}`.toLocaleLowerCase("ro").includes(term))
    .sort((a,b) => Number(a.inventoryNumber ?? 0) - Number(b.inventoryNumber ?? 0) || title(a).localeCompare(title(b),"ro"));
  const intake = editing && selected.type === "equipment" && current
    ? (await db.rpc("business_equipment_intake", { p_sanity_id: id, p_data: null })).data : null;
  const blocked = draftConflict(current?._id.startsWith("drafts.") ? current : undefined, records.find(item => item._id === id));
  const assets = editing && videoSlots(selected.type, current).length ? await videoLibrary() : [];
  const messages: Record<string,string> = {
    video: "Verifică sursa și formatul MP4. Pentru eliminare bifează explicit opțiunea din fișă.",
    links: "Verifică eticheta și adresa fiecărui link asociat.",
    publicat: productionEditor()?"Publicat pe website.":"Previzualizarea locală a fost actualizată.",
    "test-publicat": "Datasetul de test a fost actualizat.",
    ciorna: "Ciorna a fost salvată.",
    reserved: "Pozițiile 1–51 sunt rezervate catalogului recuperat. Alege un număr de la 52 în sus.",
    invalid: "Datele nu au putut fi salvate. Verifică câmpurile, adresa unică și numărul de inventar.",
    conflict: "Documentul s-a schimbat într-o altă sesiune. Redeschide-l înainte de editare.",
    achizitie: "Catalogul a fost salvat. Verifică și retrimite datele private pentru a finaliza achiziția.",
    nesincronizat: "Documentul a fost actualizat. Sincronizarea comercială trebuie reluată din Inventar și stocuri.",
  };
  return <main className="px-4 py-6 sm:px-7 lg:px-8 lg:py-8">
    <Link href="/gestiune/website" className="mb-4 inline-block text-brand">← Website</Link>
    {selected.key==="booking"&&<Link className={secondary+" mb-3 ml-4"} href="/gestiune/editorial/parteneri">Artiști și date de contact</Link>}
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <h1 className="text-3xl font-medium tracking-wide sm:text-4xl">{selected.label}</h1>
      <div className="flex flex-wrap gap-2">
        <Link className={secondary} href={selected.publicPath}>Vezi pagina publică</Link>
        {editable && selected.type !== "sitePage" && <Link className={primary} href={`${path}?id=nou`}>Adaugă</Link>}
      </div>
    </div>
    {selected.type==="equipment"&&productionEditor()&&<p className={panel}>După publicare verifică diferențele în Inventar. Pentru alocarea automată a numerelor noi folosește Achiziții și logistică.</p>}
    {selected.type==="equipment"&&<div className="mb-4 flex flex-wrap gap-3"><Link href="/gestiune/editorial/categorii?id=nou" className={secondary}>Adaugă categorie</Link><Link href="/gestiune/logistica#adauga" className={secondary}>Achiziție internă</Link></div>}
    {current?.proVisibility==="trash"&&<p className={panel}>În coș · selectează Vizibil și publică pentru restaurare.</p>}
    {input.stare && Object.hasOwn(messages,input.stare) && <p role="status" className="mb-4 rounded-xl border border-white/10 bg-black/50 p-3 text-sm text-zinc-200">{messages[input.stare]}</p>}
    {!editable ? <section className={panel}>Editarea nu este activă în acest mediu. <a className="underline" href="/gestiune?sectiune=integrari">Verifică integrările</a>.</section> :
      <div className={editing && selected.type !== "sitePage" ? "grid items-start gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)]" : "grid gap-4"}>
        {selected.type !== "sitePage" && <section className={panel}>
          <form method="get" action={path} className="mb-4 flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-1"><Label title={`Caută în ${selected.label.toLowerCase()}`}><input name="q" defaultValue={input.q} className={field} /></Label></div>
            <button type="submit" className={secondary}>Caută</button>
          </form>
          <ul className="divide-y divide-white/10">
            {shown.map((doc) => <li key={doc._id}>
              <Link className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm hover:text-brand" href={`${path}?id=${encodeURIComponent(cleanId(doc._id))}`}>
                <span className="break-words">{doc.inventoryNumber != null && `#${doc.inventoryNumber} · `}{title(doc)}</span>
                <span className="shrink-0 text-xs text-zinc-400">{doc._id.startsWith("drafts.") ? "Ciornă" : doc.proVisibility==="trash"?"În coș":doc.proVisibility==="hidden"?"Ascuns":doc.archived?"Arhivat":doc._rev==="legacy"?"Din website":"Publicat"} →</span>
              </Link>
            </li>)}
          </ul>
          {!shown.length && <p className="text-sm text-zinc-400">Nu există documente pentru această selecție.</p>}
        </section>}
        {editing && <EditForm key={id+(current?._rev??"")} module={selected} doc={current} assets={assets} blocked={blocked} id={id} categories={published(categories)} services={published(services)} intake={intake} initial={initial} />}
      </div>}
  </main>;
}
