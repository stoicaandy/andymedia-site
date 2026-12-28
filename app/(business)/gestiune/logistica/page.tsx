import { labelFormats, defaultLabel } from "@/lib/business/units";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import Image from "next/image";
import { requireBusinessAdmin } from "@/lib/business/server";
import { listEditable, editorialWritable } from "@/lib/business/editorial-store";
import { billingUnits } from "@/lib/business/database";
import { registryPath } from "@/lib/business/logistics-registry";
import { unitUuid } from "@/lib/business/units";
import { Check, DurationFields, field, fields, Label, Notes, Notice, panel, primary, secondary, TextField } from "../ui";
import UnitScanner from "../unitati/UnitScanner";
import MediaField from "../editorial/[modul]/MediaField";
import PackingEditor from "./PackingEditor";
import QuickEquipment from "./QuickEquipment";
import { manageLogistics, publishBatch, registerAdditionalEquipment, registerBatch, replaceContainerContents } from "./actions";

export const dynamic = "force-dynamic";
const labels="/gestiune/unitati/etichete";
const states={ready:"Disponibil",fault:"Defect",maintenance:"În mentenanță",retired:"Retras"};
const eventNames:Record<string,string>={loaded:"Încărcat",returned:"Returnat",missing:"Componentă lipsă",fault:"Componentă defectă",
  "moved-in":"Componentă adăugată","moved-out":"Componentă mutată"};
const time=new Intl.DateTimeFormat("ro-RO",{dateStyle:"short",timeStyle:"short",timeZone:"Europe/Bucharest"});
const messages:Record<string,string>={publicat:"Modelul a fost publicat în catalog.",publicare:"Achiziția este salvată. Publicarea are un conflict.",
  relua:"Documentul public a fost salvat. Reia publicarea pentru a finaliza legătura cu inventarul."};

export default async function LogisticsPage({searchParams}:{searchParams:Promise<{batch?:string;container?:string;stare?:string;project?:string;model?:string}>}) {
  const db=await requireBusinessAdmin();
  const args=await searchParams;
  const batchId=args.batch && unitUuid.test(args.batch) ? args.batch : "";
  const boxId=args.container && unitUuid.test(args.container) ? args.container : "";
  const [registry,inventory,production,unitsResult,categories,batch,history]=await Promise.all([
    db.rpc("business_logistics",{p_operation:"list",p_data:{}}),
    db.from("business_inventory").select("id,title,stock_unit,archived").order("title"),
    db.rpc("business_production",{p_operation:"list",p_data:{}}),
    db.rpc("business_units",{p_operation:"list",p_data:{}}),
    listEditable("equipmentCategory"),
    batchId ? db.rpc("business_logistics",{p_operation:"acquisition",p_data:{id:batchId}}) : null,
    boxId ? db.rpc("business_logistics",{p_operation:"history",p_data:{id:boxId}}) : null,
  ]);
  if (registry.error || inventory.error || production.error || unitsResult.error || batch?.error || history?.error) throw Error("Registrul logistic nu a putut fi consultat.");
  const types=registry.data?.types??[];
  const units=unitsResult.data?.units??[];
  const boxes=registry.data?.containers??[];
  const memberships=registry.data?.members??[];
  const projects=production.data?.projects??[];
  const groups=registry.data?.groups??[];
  const current=boxes.find(box=>box.id===boxId);
  const items=current? units.filter(unit=>memberships.some(relation=>relation.unit_id===unit.id && relation.container_id===current.id)):[];
  const batchUnits=new Set(registry.data?.acquisitionUnits?.filter(unit=>unit.acquisition_id===batchId).map(unit=>unit.id));
  const batchBoxes=boxes.filter(box=>memberships.some(relation=>relation.container_id===box.id && batchUnits.has(relation.unit_id)));
  const edits=editorialWritable();
  const projectSelect=(includeClosed=false)=><Label title="Proiect"><select className={field} name="project" required defaultValue={args.project??""}>
    <option value="">Alege proiectul</option>{projects.filter(project=>includeClosed || ["planned","confirmed"].includes(project.status)).map(project=>
      <option key={project.id} value={project.id}>{project.title} · {project.starts&&project.ends?time.format(new Date(project.starts))+" – "+time.format(new Date(project.ends)):"Interval neconfigurat"}</option>)}
  </select></Label>;
  const movementFields=(id:string)=> <>
    <input type="hidden" name="id" value={id} />
    {projectSelect()}
    <TextField name="starts" type="datetime-local" title="Început (ora României)" required />
    <DurationFields name="duration" value={240} />
    <button className={primary} name="operation" value="reserve">Verifică stocul și rezervă componentele</button>
  </>;
  const printFields=<div className={fields}>
    <Label title="Format etichetă"><select name="format" className={field} defaultValue={defaultLabel}>
            {labelFormats.map(size=><option key={size} value={size}>{size.replace("x"," × ")} mm{size===defaultLabel?" · standard":""}</option>)}
    </select></Label>
    <TextField name="margin" title="Margine A4 (mm)" type="number" value={8} />
    <TextField name="gap" title="Distanță (mm)" type="number" value={3} /><Check title="Include numele modelului sau al containerului" name="model" checked />
    <Check title="Include numele și marcajul colorat al lotului" name="lot" />
  </div>;
  return <main className="grid gap-5 p-4 sm:p-8">
    <h1 className="text-3xl font-semibold">Achiziții și logistică</h1>
    <Notice state={args.stare} />
    {args.stare && messages[args.stare] && <p role="status" className="text-brand">{messages[args.stare]}</p>}
    {!boxId && <section id="adauga" className={panel}>
      <h2 className="text-xl font-semibold">Adaugă echipament</h2>
      <div className="mt-3 flex flex-wrap gap-3"><Link className={secondary} href="/gestiune/editorial/categorii?id=nou">Adaugă categorie</Link>
        <Link className={secondary} href="/gestiune/editorial/echipamente?id=nou">Fișă publică și tarif privat</Link>
      </div>
      <QuickEquipment id={randomUUID()} categories={categories.filter(category=>!category.archived&&!category._id.startsWith("drafts.")).map(({_id,title})=>({_id,title:String(title)}))} />
    </section>}
    {!boxId&&<details className={panel} id="stoc" open={Boolean(args.model)}>
      <summary className="cursor-pointer font-semibold">Adaugă la stocul unui model existent</summary>
      <form className={fields+" mt-3"} action={registerAdditionalEquipment}>
        <input type="hidden" name="id" value={randomUUID()} />
        <Label title="Model"><select name="model" className={field} required defaultValue={args.model??""}><option value="">Alege modelul</option>
          {inventory.data?.filter(item=>!item.archived&&item.stock_unit==="piece").map(item=><option key={item.id} value={item.id}>{item.title}</option>)}
        </select></Label>
        <TextField name="quantity" title="Cantitate adăugată" type="number" value={1} required />
        <Label title="Container (opțional)"><select className={field} name="box" defaultValue=""><option value="">Fără container</option>
          {boxes.filter(box=>box.technical==="ready").map(box=><option key={box.id} value={box.id}>{box.label}</option>)}
        </select></Label>
        <button className={primary}>Adaugă unitățile</button>
      </form>
    </details>}
    {batch?.data?.model && <section id="lot-salvat" className={panel}>
      <h2 className="text-xl font-semibold">Lot înregistrat · {batch.data.model.title}</h2>
      <p className="my-3">{batchUnits.size} unități · {batchBoxes.length} containere</p>
      <ul className="mb-3">{units.filter(unit=>batchUnits.has(unit.id)).map(unit=><li key={unit.id}>
        <Link className="underline" href={"/gestiune/unitati?id="+unit.id}>{unit.unit_number}</Link>
      </li>)}{batchBoxes.map(box=><li key={box.id}><Link className="underline" href={registryPath+"?container="+box.id}>{box.code} · {box.label}</Link></li>)}</ul>
      <div className="flex flex-wrap gap-3">
        <a className={primary} target="_blank" rel="noopener" href={labels+"?batch="+batchId+"&inline=1"}>Previzualizează etichetele achiziției</a>
        <a className={secondary} href={labels+"?batch="+batchId}>Descarcă etichetele A4</a>
      </div>
      {batch.data.details?.mode==="new" && batch.data.model.asset_public!==false && edits && <form action={publishBatch} className="mt-4 flex flex-wrap items-center gap-3">
        <input type="hidden" name="id" value={batchId} />
        {!batch.data.details.categoryId && <Label title="Categorie pentru catalog"><select className={field} name="categoryId" required defaultValue="">
          <option value="">Alege categoria</option>{categories.filter(category=>!category.archived&&!category._id.startsWith("drafts.")).map(category=><option key={category._id} value={category._id}>{String(category.title)}</option>)}
        </select></Label>}
        {args.stare==="categorie"&&<p role="alert" className="text-brand">Alege o categorie activă pentru publicarea în catalog.</p>}
        <Check title="Afișează cantitatea deținută în catalog" name="showStock" checked={batch.data.details.showStock} />
        <button className={primary}>Publică modelul pe website</button>
      </form>}
    </section>}
    {current && <section className={panel}>
      <h2 className="text-xl font-semibold">{current.code} · {current.label}</h2>
      <p className="my-2 text-zinc-300">{current.type} · {states[current.technical as keyof typeof states]} · {items.length}{current.capacity ? " / "+current.capacity : ""} componente</p>
      <div className="flex gap-3 overflow-x-auto">
        {current.photos?.map(photo=><Image key={photo} className="my-3 shrink-0 rounded-xl object-contain" src={registryPath+"/foto?id="+current.id+"&v="+photo}
          alt={current.label} width={280} height={180} unoptimized />)}
      </div>
      <details className="my-4" id="continut">
        <summary className="cursor-pointer">Modifică integral conținutul</summary>
        <form action={replaceContainerContents} className="mt-3 grid gap-3">
          <input type="hidden" name="id" value={current.id} />
          <div className="max-h-72 overflow-auto">{units.filter(unit=>unit.technical!=="retired").map(unit=><label key={unit.id} className="flex items-center gap-2 py-2">
            <input name="units" type="checkbox" value={unit.id} defaultChecked={items.some(item=>item.id===unit.id)} />
            {unit.unit_number} · {unit.title}
          </label>)}</div>
          <button className={primary}>Salvează conținutul</button>
        </form>
      </details>
      <a className={secondary} target="_blank" rel="noopener" href={labels+"?individual=1&inline=1&id="+current.id}>Previzualizează eticheta individuală</a>
      <details className="group mt-3 rounded-lg border border-white/10 p-3">
        <summary className="cursor-pointer">Fișa containerului</summary>
        <form action={manageLogistics} className={fields+" mt-3"}>
          <input type="hidden" name="id" value={current.id} />
          <TextField name="capacity" title="Capacitate în unități (opțional)" type="number" value={current.capacity} />
          <TextField name="label" title="Denumire" value={current.label} required max={160} />
          <Label title="Tip"><select name="type" className={field} defaultValue={current.type}>{types.map(type=><option key={type}>{type}</option>)}</select></Label>
          <Label title="Stare"><select name="technical" className={field} defaultValue={current.technical}>{Object.entries(states).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></Label>
          <TextField name="location" title="Locație" value={current.location} max={300} />
          <TextField name="dimensions" title="Dimensiuni" value={current.dimensions} max={100} />
          <TextField name="weight" title="Greutate (kg)" value={current.weight_kg} />
          <Notes name="notes" title="Observații" value={current.notes} max={2500} />
          <Label title="Model comercial tarifabil asociat"><select name="billableModel" className={field} defaultValue={current.billable_model_id??""}>
            <option value="">Fără tarifare proprie</option>{inventory.data?.filter(item=>!item.archived).map(item=><option key={item.id} value={item.id}>{item.title}</option>)}
          </select></Label>
          <button className={secondary} name="operation" value="container">Salvează fișa</button>
        </form>
        {current.billable_model_id && <Link className={secondary+" mt-3"} href={"/gestiune?sectiune=tarife&pozitie="+current.billable_model_id}>Tariful modelului comercial asociat</Link>}
        {current.technical==="retired" && !items.length && !current.acquisition_id && !current.photo_id && <form action={manageLogistics} className="my-4 grid gap-2">
          <input type="hidden" name="id" value={current.id} />
          <TextField required name="confirm" title={"Ștergere definitivă permisă doar fără istoric. Scrie "+current.code+" pentru confirmare"} />
          <button className={secondary} name="operation" value="delete">Șterge definitiv containerul</button>
        </form>}
        {(current.photos?.length??0)<12 && <form className="mt-4 grid gap-2" method="post" action={registryPath+"/foto"} encType="multipart/form-data">
          <input type="hidden" name="id" value={current.id} />
          <Label title="Fotografie privată · JPEG, PNG sau WebP"><input className={field} name="photo" type="file" accept="image/jpeg,image/png,image/webp" required /></Label>
          <button className={secondary}>Adaugă fotografie (maximum 12)</button>
        </form>}
      </details>
      <ul className="my-4 divide-y divide-white/10">{items.map(unit=><li className="py-2" key={unit.id}><Link className="underline" href={"/gestiune/unitati?id="+unit.id}>{unit.unit_number} · {unit.title}</Link></li>)}</ul>
      <div className="grid gap-3 lg:grid-cols-2">
        <form action={manageLogistics} className="grid gap-3 rounded-lg border border-white/10 p-3">
          <input name="back" type="hidden" value={current.id} />
          {movementFields(current.id)}
        </form>
        <form action={manageLogistics} className="grid gap-3 rounded-lg border border-white/10 p-3">
          <input name="id" type="hidden" value={current.id} /><input name="back" type="hidden" value={current.id} />
          {projectSelect(true)}
          <div className="flex flex-wrap gap-2"><button className={primary} name="operation" value="loaded">Confirmă încărcarea</button>
            <button className={secondary} name="operation" value="returned">Confirmă returnarea</button></div>
          <Label title="Componentă de verificat"><select name="unit" className={field} defaultValue="">
            <option value="">Alege componenta</option>{items.map(unit=><option key={unit.id} value={unit.id}>{unit.unit_number} · {unit.title}</option>)}
          </select></Label>
          <div className="flex flex-wrap gap-2"><button className={secondary} name="operation" value="missing">Marchează lipsa</button>
            <button className={secondary} name="operation" value="fault">Marchează defecțiunea</button></div>
        </form>
      </div>
      <h3 className="mt-4 font-semibold">Istoricul conținutului</h3>
      {(history?.data?.events??[]).map((event,index)=><details className="my-2 rounded-lg border border-white/10 p-3" key={index}>
        <summary className="cursor-pointer">{eventNames[event.kind]??event.kind} · {time.format(new Date(event.created_at))}{event.project_id && " · "+(projects.find(project=>project.id===event.project_id)?.title??"Proiect")}</summary>
        {Array.isArray(event.snapshot) ? <ul className="mt-2">{event.snapshot.map(entry=><li key={entry.id}>{entry.number} · {entry.title} · {states[entry.technical as keyof typeof states]}{entry.result==="missing"?" · Lipsă":""}</li>)}</ul> : <p className="mt-2 text-sm">{units.find(unit=>unit.id===(event.snapshot as {unit?:string})?.unit)?.unit_number??"Componentă înregistrată"}</p>}
      </details>)}
    </section>}
    <details className={panel}>
      <summary className="cursor-pointer text-xl font-semibold">Opțiuni avansate pentru achiziții și împachetare</summary>
      <form action={registerBatch} className="mt-4 grid gap-4">
        <input type="hidden" name="id" value={randomUUID()} />
        <div className={fields}>
          <Label title="Tipul operațiunii"><select className={field} name="mode">
            <option value="new">Model nou și stoc inițial</option>
            <option value="added">Achiziție suplimentară la un model existent</option>
            <option value="existing">Identifică unități deja deținute</option>
          </select></Label>
          <Label title="Model existent"><select className={field} name="model" defaultValue="">
            <option value="">Pentru operațiuni pe modele existente</option>{inventory.data?.filter(item=>!item.archived && item.stock_unit==="piece").map(item=><option key={item.id} value={item.id}>{item.title}</option>)}
          </select></Label>
          <TextField name="title" title="Denumire model nou" max={200} />
          <Label title="Destinația bunului"><select name="assetKind" className={field}>
            <option value="rental">Echipament pentru închiriere</option><option value="internal">Bun intern</option>
            <option value="it">Infrastructură IT</option><option value="tools">Scule și accesorii</option>
            <option value="spares">Piese de schimb</option><option value="consumables">Consumabile</option>
          </select></Label>
          <TextField name="manufacturer" title="Producător" max={150} />
          <Label title="Categorie model nou"><select name="categoryId" className={field} defaultValue="">
            <option value="">Alege categoria</option>{categories.filter(doc=>!doc.archived && !doc._id.startsWith("drafts.")).map(doc=><option key={doc._id} value={doc._id}>{String(doc.title)}</option>)}
          </select></Label>
          <TextField name="quantity" title="Număr de unități" type="number" required />
          <TextField name="cost" title="Preț de achiziție privat (RON)" />
          <Label title="Preț achiziție pentru"><select name="costMode" className={field}><option value="individual">O unitate</option><option value="total">Întregul lot</option></select></Label>
          <Label title="Furnizor"><select name="supplier" className={field}><option value="">Nespecificat</option>{production.data?.suppliers.map(supplier=><option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></Label>
          <TextField name="purchased" title="Data achiziției" type="date" />
          <TextField name="warranty" title="Garanție până la" type="date" />
          <TextField name="rate" title="Tarif de închiriere (RON, se activează dacă este introdus)" />
          <Label title="Unitate tarifară"><select name="billing" className={field}>{billingUnits.map(unit=><option key={unit}>{unit}</option>)}</select></Label>
          <TextField name="conversion" title="Bucăți per unitate tarifară" value={1} />
          <Check name="showStock" title="Propune afișarea stocului la publicare" />
        </div>
        <Notes name="description" title="Descriere model nou" max={6000} />
        {edits && <><p>Încarcă în Sanity doar imagini pentru catalogul public. Păstrează fotografiile private în fișa logistică.</p><MediaField /><Label title="Fotografii suplimentare pentru modelul nou"><input name="photos" type="file"
          className={field} multiple accept="image/jpeg,image/png,image/webp" /></Label></>}
        <Notes name="series" title="Serii opționale · o serie pe rând, în ordinea unităților" max={35000} />
        <PackingEditor types={types} boxes={boxes.filter(box=>box.technical==="ready")} />
        <button className={primary}>Salvează lotul și generează unitățile</button>
      </form>
    </details>
    <section id="etichete" className={panel}>
      <h2 className="text-xl font-semibold">Containere și etichete</h2>
      <div className="my-3 flex flex-wrap gap-2"><Link className={secondary} href="/gestiune/etichete">Etichete QR</Link><UnitScanner /></div>
      <div className="my-3 flex flex-wrap gap-2">{boxes.filter(box=>box.technical!=="retired").map(box=><Link className={secondary+" flex-col"} key={box.id} href={registryPath+"?container="+box.id}>
        {box.photo_id && <Image src={registryPath+"/foto?id="+box.id+"&v="+box.photo_id} alt={box.label} width={156} height={112} className="h-28 object-contain" unoptimized />}
        {box.code} · {box.label}</Link>)}</div>
      <details className="my-3"><summary className="cursor-pointer">Arhivă containere</summary>
        <p className="my-2 text-sm">Pentru arhivare, golește containerul și alege starea Retras în fișă. Pentru reactivare alege Disponibil.</p>
        {boxes.filter(box=>box.technical==="retired").map(box=><Link key={box.id} className={secondary} href={registryPath+"?container="+box.id}>{box.code} · {box.label}</Link>)}
      </details>
      <details className="my-3"><summary className="cursor-pointer">Adaugă un tip sau un container gol</summary>
        <form action={manageLogistics} className={fields+" my-3"}><TextField name="label" title="Tip nou" required max={75} />
          <button className={secondary} name="operation" value="type">Adaugă tipul</button></form>
        <form action={manageLogistics} className={fields}><TextField name="capacity" title="Capacitate în unități (opțional)" type="number" />
          <TextField name="label" title="Denumire container" required max={160} />
          <Label title="Tip"><select name="type" className={field}>{types.map(type=><option key={type}>{type}</option>)}</select></Label>
          <button className={secondary} name="operation" value="container">Adaugă containerul</button></form>
      </details>
      <details className="my-3"><summary className="cursor-pointer">Mută o unitate fizică</summary>
        <form action={manageLogistics} className={fields+" my-3"}>
          {current && <input type="hidden" name="back" value={current.id} />}
          <Label title="Unitate"><select name="unit" className={field} required defaultValue=""><option value="">Selectează</option>
            {units.filter(unit=>unit.technical!=="retired").map(unit=><option value={unit.id} key={unit.id}>{unit.unit_number} · {unit.title}</option>)}</select></Label>
          <Label title="Destinație"><select name="id" className={field}><option value="">Elimină din container</option>
            {boxes.filter(box=>box.technical==="ready").map(box=><option value={box.id} key={box.id}>{box.code} · {box.label}</option>)}</select></Label>
          <button className={secondary} name="operation" value="move">Confirmă mutarea</button>
        </form>
      </details>
      <details className="my-3"><summary className="cursor-pointer">Configurează și imprimă etichete</summary>
        <form action={labels} className="grid gap-3 pt-3">
          {printFields}
          <p className="text-sm text-zinc-400">Fără selecție, se exportă toate unitățile și containerele active.</p>
          <div className="grid gap-1">{[...units.map(unit=>({id:unit.id,text:unit.unit_number+" · "+unit.title})),...boxes.map(box=>({id:box.id,text:box.code+" · "+box.label}))].map(item=>
            <label key={item.id} className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="accent-brand" name="id" value={item.id}/>{item.text}</label>)}</div>
          <div className="flex flex-wrap gap-2">
            <button className={secondary} name="inline" value="1" formTarget="_blank">Previzualizează A4</button>
            <button className={primary}>Descarcă A4</button>
            <button className={secondary} name="individual" value="1">Descarcă individual, o singură selecție</button>
          </div>
        </form>
      </details>
    </section>
    <section className={panel}>
      <h2 className="text-xl font-semibold">Grupuri tehnice reutilizabile</h2>
      {[...groups,null].map(group=><details key={group?.id??"new"} className="mt-3 border-t border-white/10 py-3">
        <summary className="cursor-pointer">{group?.label??"Creează un grup"}</summary>
        <form action={manageLogistics} className="grid gap-2 pt-3">
          {group && <input type="hidden" name="id" value={group.id} />}
          <TextField name="label" title="Denumire grup" value={group?.label} required max={160} />
          {units.map(unit=><label key={unit.id} className="flex min-h-11 items-center gap-3 text-sm"><input className="accent-brand" type="checkbox" name="units" value={unit.id}
            defaultChecked={group?.units.includes(unit.id)} />{unit.unit_number} · {unit.title}</label>)}
          <button className={secondary} name="operation" value="group">Salvează grupul</button>
        </form>
        {group && <form action={manageLogistics} className={fields+" mt-4 border-t border-white/10 pt-4"}>{movementFields(group.id)}</form>}
      </details>)}
    </section>
  </main>;
}
