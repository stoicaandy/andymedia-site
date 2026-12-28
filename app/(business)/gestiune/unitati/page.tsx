import { labelFormats, defaultLabel } from "@/lib/business/units";
import { unitHolds } from "@/lib/business/units";
import Link from "next/link";
import Image from "next/image";
import { requireBusinessAdmin } from "@/lib/business/server";
import { unitUuid, unitsPath, type PhysicalUnit } from "@/lib/business/units";
import { businessDate, Check, field, fields, Label, Notes, Notice, panel, primary, secondary, TextField } from "../ui";
import { changeUnitAvailability, findUnit, saveUnit } from "./actions";
import UnitScanner from "./UnitScanner";

export const dynamic = "force-dynamic";
const condition = { ready: "Disponibilă tehnic", fault: "Defectă", maintenance: "În mentenanță", retired: "Retrasă" };
const eventLabels: Record<string,string> = { saved:"Fișă actualizată",assigned:"Asociată proiectului",loaded:"Încărcată",returned:"Returnată",
  counted:"Inventariată",fault:"Defecțiune",maintenance:"Mentenanță" };

function Details({ unit }: { unit?: PhysicalUnit }) {
  return <div className={fields}>
    <Label title="Număr individual de inventar"><input name="number" defaultValue={unit?.unit_number} readOnly={!!unit} required maxLength={75} className={field} /></Label>
    <TextField name="serial" title="Serie" value={unit?.serial} max={150} />
    <TextField name="purchase_date" title="Data achiziției" type="date" value={unit?.purchase_date} />
    <TextField name="price" title="Cost achiziție privat (RON)" value={unit?.purchase_bani != null ? (unit.purchase_bani/100).toFixed(2) : ""} />
    <TextField name="warranty" title="Garanție până la" type="date" value={unit?.warranty_until} />
    <TextField name="location" title="Locație" value={unit?.location} max={300} />
    <Label title="Stare tehnică"><select name="technical" className={field} defaultValue={unit?.technical ?? "ready"}>
      {Object.entries(condition).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
    </select></Label>
    <Notes name="notes" title="Observații private" value={unit?.notes} max={2500} />
  </div>;
}

export default async function UnitsPage({ searchParams }: { searchParams: Promise<{id?:string; stare?:string}> }) {
  const db = await requireBusinessAdmin();
  const args = await searchParams;
  const id = typeof args.id === "string" && unitUuid.test(args.id) ? args.id : undefined;
  const [roster, selection, inventory, production, logistics] = await Promise.all([
    db.rpc("business_units",{p_operation:"list",p_data:{}}),
    id ? db.rpc("business_units",{p_operation:"read",p_data:{id}}) : null,
    db.from("business_inventory").select("id,title,stock_unit,archived,stock_quantity,catalog_quantity").order("title"),
    db.rpc("business_production",{p_operation:"list",p_data:{}}),
    id?db.rpc("business_logistics",{p_operation:"list",p_data:{}}):null,
  ]);
  if (roster.error || selection?.error || inventory.error || production.error || !production.data) throw Error("Registrul unităților nu este disponibil.");
  const units = roster.data?.units ?? [];
  const unit = selection?.data?.unit;
  const media = unit ? await db.rpc("business_unit_resources",{p_unit:unit.id,p_id:null,p_filename:null,p_mime:null,p_shared:false}) : null;
  const photo=media?.data?.find(file=>file.mime==="image/webp");
  const containerId=logistics?.data?.members?.find(item=>item.unit_id===unit?.id)?.container_id;
  const container=logistics?.data?.containers?.find(item=>item.id===containerId);
  const model = inventory.data?.find(item => item.id === unit?.inventory_id);
  const related = units.filter(item => item.inventory_id === unit?.inventory_id);
  const {suppliers,projects,reservations} = production.data;
  const asOf = Date.parse(roster.data?.asOf ?? "");
  const bookings = reservations.filter(item => item.inventory_id === unit?.inventory_id && !item.supplier_id &&
    Date.parse(item.ends)>asOf && projects.some(p => p.id===item.project_id && ["planned","confirmed"].includes(p.status)));
  const reservedNow = bookings.filter(item=>Date.parse(item.starts)<=asOf).reduce((sum,item)=>sum+item.quantity,0);
  const lastMovement = selection?.data?.events?.find(event=>["loaded","returned"].includes(event.kind));
  const pendingReturn = lastMovement?.kind === "loaded" ? projects.find(project=>project.id===lastMovement.project_id) : undefined;
  const unavailable = related.filter(item=>item.technical==="fault" || item.technical==="maintenance").length;
  const owned = model && Number(model.catalog_quantity ?? model.stock_quantity)
    + related.filter(item=>item.additional&&item.technical!=="retired").length
    - related.filter(item=>!item.additional&&item.technical==="retired").length;
  const title = model?.title ?? "";
  const supplierOptions = (value?: string | null) => <Label title="Furnizor"><select name="supplier" className={field} defaultValue={value ?? ""}>
    <option value="">Nespecificat</option>{suppliers.map(supplier => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
  </select></Label>;
  return <main className="grid gap-5 p-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:p-8">
    <h1 className="text-3xl font-semibold">Unități fizice și logistică</h1>
    <Notice state={args.stare} />
    {args.stare === "rezervare" && <p role="alert" className="text-brand">Verifică rezervarea și starea unității. Operațiunea intră în conflict cu o rezervare.</p>}
    <section id="scanare" className={panel}>
      <UnitScanner />
      <form className="mt-4 flex flex-wrap items-end gap-3" action={findUnit}>
        <TextField name="number" title="Caută după număr individual" max={75} required />
        <button className={secondary}>Deschide fișa</button>
      </form>
      {(args.stare === "inexistent" || (id && !unit)) && <p className="mt-3 text-brand">Unitatea nu există.</p>}
    </section>
    {unit && <section className={panel}>
      <Link className={secondary} href={unitsPath+"#scanare"}>Înapoi la scanare</Link>
      <h2 className="mt-4 text-xl font-semibold">{unit.unit_number} · {title}</h2>
      {photo&&<Image src={unitsPath+`/resurse?unit=${unit.id}&id=${photo.id}&inline=1`} alt={title}
        width={320} height={180} unoptimized className="mt-3 max-h-52 w-auto max-w-full rounded-xl object-contain" />}
      <p className="my-2 text-brand">{unit.hold_reason?unitHolds[unit.hold_reason]:unit.technical==="retired"?"Retras":unit.technical==="ready"?"Disponibil":"Indisponibil"}
        {unit.location&&" · "+unit.location}</p>
      {container&&<Link className="underline" href={"/gestiune/logistica?container="+container.id}>{container.label}</Link>}
      {unit.notes&&<p className="my-3 whitespace-pre-wrap">{unit.notes}</p>}
      {unit.technical!=="retired"&&<form action={changeUnitAvailability} className="my-4 grid gap-2">
        <input type="hidden" name="id" value={unit.id} />
        <Label title="Motivul indisponibilității"><select className={field} name="reason" defaultValue={unit.hold_reason ?? (unit.technical==="maintenance"?"maintenance":"fault")}>
          <option value="fault">Defect</option><option value="maintenance">În service</option>
          {Object.entries(unitHolds).map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select></Label>
        <Notes name="detail" title="Mențiune (opțional)" max={2460} />
        <div className="flex flex-wrap gap-2">
          <button className={primary} name="availability" value="available">Marchează disponibil</button>
          <button className={secondary} name="availability" value="unavailable">Marchează indisponibil</button>
        </div>
      </form>}
      <p className="mt-2 text-sm text-zinc-300">Deținute {owned ?? "—"} · Rezervate acum {reservedNow} · Indisponibile tehnic {unavailable} · Disponibile acum {Math.max(0,Number(model?.stock_quantity ?? 0)-reservedNow)}</p>
      <a className={secondary+" my-4"} href={unitsPath+"/etichete?individual=1&inline=1&id="+unit.id} target="_blank" rel="noopener">Previzualizează eticheta individuală</a>
      <details><summary className="cursor-pointer">Datele tehnice și de achiziție</summary>
      <form action={saveUnit} className="mt-3 grid gap-3">
        <input type="hidden" name="id" value={unit.id} />
        <Details unit={unit} />{supplierOptions(unit.supplier_id)}
        <button className={primary} name="operation" value="save">Salvează fișa</button>
      </form>
      </details>
      <div className="mt-5 grid gap-3">
        <form action={saveUnit} className="grid gap-3 border-t border-white/10 pt-4">
          <input type="hidden" name="id" value={unit.id} />
          <Notes name="detail" title="Observație pentru jurnal" max={2500} />
          <div className="flex flex-wrap gap-2">
            {["counted","fault","maintenance"].map(kind => <button key={kind} className={secondary} name="operation" value={kind}>
              {kind==="counted" ? "Confirmă inventarierea" : kind==="fault" ? "Raportează defecțiunea" : "Înregistrează mentenanța"}
            </button>)}
          </div>
        </form>
        {bookings.map(booking => {
          const project = projects.find(item=>item.id===booking.project_id)!;
          return <form key={booking.id} action={saveUnit} className="grid gap-3 border-t border-white/10 pt-3">
            <input type="hidden" name="id" value={unit.id} /><input type="hidden" name="project" value={project.id} />
            <input type="hidden" name="reservation" value={booking.id} />
            <strong>{project.title} · {businessDate.format(new Date(booking.starts))}</strong>
            <div className="flex flex-wrap gap-2"><button className={secondary} name="operation" value="assign">Asociază unitatea</button>
              <button className={secondary} name="operation" value="loaded">Confirmă încărcarea</button>
              <button className={secondary} name="operation" value="returned">Confirmă returnarea</button></div>
          </form>;
        })}
        {pendingReturn && !bookings.some(item=>item.project_id===pendingReturn.id) && <form action={saveUnit}>
          <input type="hidden" name="id" value={unit.id} /><input type="hidden" name="project" value={pendingReturn.id} />
          <button className={secondary} name="operation" value="returned">Confirmă returnarea · {pendingReturn.title}</button>
        </form>}
      </div>
      <h3 className="mt-5 font-semibold">Istoric</h3>
      <ul className="mt-2 divide-y divide-white/10">{selection?.data?.events?.map(event => <li className="py-2 text-sm" key={event.id}>
        {businessDate.format(new Date(event.created_at))} · {eventLabels[event.kind]}{event.detail && " · "+event.detail}
      </li>)}</ul>
      <h3 className="mt-5 font-semibold">Fotografii și documente private</h3>
      <ul className="my-3">{media?.data?.map(file=><li key={file.id}>
        <a className="inline-flex min-h-11 items-center underline" href={unitsPath+`/resurse?unit=${unit.id}&id=${file.id}`}>{file.filename}</a>
        {file.model_shared&&<span className="ml-2 text-zinc-400">Toate unitățile modelului</span>}
      </li>)}</ul>
      <form className="grid gap-3" action={unitsPath+"/resurse"} method="post" encType="multipart/form-data">
        <input type="hidden" name="unit" value={unit.id} />
        <Label title="Fotografie sau PDF · maximum 2,5 MB"><input type="file" name="file" className={field}
          accept="image/jpeg,image/png,image/webp,application/pdf" required /></Label>
        <Check title="Disponibil pentru toate unitățile modelului" name="modelShared" />
        <button className={secondary}>Încarcă în fișa privată</button>
      </form>
    </section>}
    <details className={panel}>
      <summary className="cursor-pointer">Adaugă unitate fizică</summary>
      <form action={saveUnit} className="mt-4 grid gap-3">
        <Label title="Model din catalog"><select className={field} name="model" required defaultValue="">
          <option value="">Selectează modelul</option>{inventory.data?.filter(item=>!item.archived && item.stock_unit==="piece").map(item=><option key={item.id} value={item.id}>{item.title}</option>)}
        </select></Label>
        <Details />{supplierOptions()}
        <Check title="Achiziție suplimentară peste stocul de bază al catalogului" name="additional" />
        <button className={primary} name="operation" value="save">Adaugă unitatea</button>
      </form>
    </details>
    <section className={panel}><h2 className="text-xl font-semibold">Registru și etichete</h2>
      <form action={unitsPath+"/etichete"} className="mt-4 grid gap-3">
        <div className={fields}>
          <Label title="Dimensiune în milimetri"><select name="format" className={field} defaultValue={defaultLabel}>
            {labelFormats.map(size=><option key={size} value={size}>{size.replace("x"," × ")} mm{size===defaultLabel?" · standard":""}</option>)}
          </select></Label>
          <TextField name="margin" title="Margine A4 (mm)" value={8} type="number" />
          <TextField name="gap" title="Spațiu între etichete (mm)" value={3} type="number" />
          <Check title="Include denumirea modelului" name="model" checked />
        </div>
        <p className="text-sm text-zinc-300">Fără selecție se imprimă toate unitățile active. La imprimare, alege scară 100%.</p>
        <div className="grid gap-2">{units.map(item => <div key={item.id} className="flex items-center gap-3">
          <input type="checkbox" className="accent-brand" name="id" value={item.id} aria-label={"Selectează "+item.unit_number} />
          <Link className="py-2 underline" href={unitsPath+"?id="+item.id}>{item.unit_number} · {item.title}</Link>
          <span className="text-sm text-zinc-400">{item.hold_reason ? unitHolds[item.hold_reason] : condition[item.technical as keyof typeof condition]}</span>
        </div>)}</div>
        {units.length>0 && <div className="flex gap-2"><button className={secondary} name="inline" value="1" formTarget="_blank">Previzualizează A4</button>
          <button className={primary}>Descarcă etichetele PDF</button></div>}
      </form>
    </section>
  </main>;
}
