import { nova, freeCabinets, cabinetArea } from "@/lib/business/nova";
import { rental } from "@/lib/business/operations";
import { requireBusinessAdmin } from "@/lib/business/server";
import { ledVariants, selectCabinets, type CabinetSpec } from "@/lib/business/led";
import { parseDuration } from "@/lib/business/duration";
import { parseDecimal, formatMoney } from "@/lib/business/money";
import { Check, DurationFields, field, fields, Label, Notes, Notice, panel, primary, secondary, TextField } from "../ui";
import { saveTechnicalLot } from "./actions";
import Link from "next/link";

export const dynamic="force-dynamic";
const properties={
  width:"Lățime cabinet (mm)",height:"Înălțime cabinet (mm)",pixelsX:"Pixeli pe lățime",pixelsY:"Pixeli pe înălțime",
  caseCapacity:"Cabinete per flightcase",kg:"Greutate cabinet (kg)",watts:"Consum nominal cabinet (W)",maxWatts:"Consum maxim cabinet (W)",
  pitch:"Pixel pitch",receiving:"Receiving card",module:"Modul LED",driver:"Driver IC",refresh:"Refresh rate",
  brightness:"Luminozitate",processor:"Procesor și setări",spares:"Piese de schimb compatibile",
} as const;
const format=new Intl.NumberFormat("ro-RO",{maximumFractionDigits:2});
const statusLabels={compatible:"Compatibil",incompatible:"Incompatibil",unchecked:"Neverificat",conditional:"Compatibil condiționat"};
type Search={stare?:string;lot?:string|string[];width?:string;height?:string;starts?:string;durationHours?:string;durationMinutes?:string;rotate?:string;check?:string};

export default async function LedPage({searchParams}:{searchParams:Promise<Search>}) {
  const db=await requireBusinessAdmin();
  const args=await searchParams;
  const starts=typeof args.starts==="string"?args.starts:"";
  const minutes=parseDuration(String(args.durationHours??""),String(args.durationMinutes??""));
  const interval=args.check==="1" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(starts)&&minutes!==null&&Number.isSafeInteger(minutes)&&minutes>0;
  const [inventory,production,availability,modelResult,prices]=await Promise.all([
    db.rpc("business_technical_lots",{p_operation:"list",p_data:{}}),
    interval ? db.rpc("business_production",{p_operation:"list",p_data:{}}):null,
    interval ? db.rpc("business_technical_lots",{p_operation:"availability",p_data:{starts,minutes}}):null,
    db.from("business_inventory").select("*").eq("inventory_number",nova.model).maybeSingle(),
    db.from("business_rates").select("*").eq("status","active"),
  ]);
  if (inventory.error || production?.error) throw Error("Registrul de loturi nu a putut fi încărcat.");
  const {lots=[],pairs=[],acquisitions=[],plans=[]}=inventory.data??{};
  const ids=new Set(Array.isArray(args.lot)?args.lot:args.lot?[args.lot]:lots.filter(lot=>lot.specs.width&&lot.specs.height).slice(0,1).map(lot=>lot.id));
  const selected=lots.filter(lot=>ids.has(lot.id));
  const model=modelResult.data;
  const preset=model && !model.archived && rental(model) && model.stock_unit==="square-metre" && /LED/i.test(model.title)
    && /3[.,]9/.test(model.title) && !lots.some(l=>l.model===model.title);
  const useNova=preset && (ids.has("nova") || !ids.size);
  const spec:CabinetSpec|undefined=useNova?nova:selected[0]?.specs;
  const free=useNova && interval && production?.data && model.asset_reservable!==false ?
    freeCabinets(model.id,Number(model.stock_quantity),production.data,starts,minutes):null;
  const rate=useNova && prices.data?.find(r=>r.inventory_id===model.id && r.billing_unit==="m²" && Number(r.units_per_billing)===1);

  const rotated=args.rotate==="1";
  const matches=useNova ? !rotated && !selected.length : selected.every(lot=>["width","height","pixelsX","pixelsY"].every(key=>lot.specs[key as keyof CabinetSpec]===spec?.[key as keyof CabinetSpec]) && (!rotated||lot.specs.rotate));
  const exceptions=selected.flatMap((lot,i)=>selected.slice(i+1).flatMap(other=>{
    const pair=pairs.find(pair=>[pair.first_id,pair.second_id].includes(lot.id)&&[pair.first_id,pair.second_id].includes(other.id));
    return pair?.status==="compatible"?[]:[`${lot.label} / ${other.label} · ${statusLabels[(pair?.status??"unchecked") as keyof typeof statusLabels]}${pair?.notes?" · "+pair.notes:""}`];
  }));
  const w=parseDecimal(String(args.width??""),3,50000)??0,h=parseDecimal(String(args.height??""),3,50000)??0;
  const variants=spec && matches && w>0&&h>0 ? ledVariants(spec,w,h,rotated):[];
  const available=(availability?.data?.cabinets??[]).filter(cabinet=>ids.has(cabinet.lot));
  return <main className="grid gap-5 p-4 sm:p-8">
    <h1 className="text-3xl font-semibold">Loturi tehnice și ecrane LED</h1>
    <Notice state={args.stare} />
    <section className={panel}>
      <h2 className="text-xl font-semibold">Configurează ecranul</h2>
      <form className="mt-4 grid gap-3" noValidate>
        <fieldset className="grid gap-2"><legend className="mb-2 text-sm">Loturi de cabinete</legend>
          {preset && <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="accent-brand" name="lot" value="nova" defaultChecked={!!useNova}/> LED P3.9 Nova · model #{model.inventory_number} · calcul pe m²</label>}
          {lots.filter(lot=>lot.specs.width&&lot.specs.height).map(lot=><label key={lot.id} className="flex min-h-11 items-center gap-3">
            <input type="checkbox" className="accent-brand" name="lot" value={lot.id} defaultChecked={ids.has(lot.id)} />
            <span className="size-3 rounded-full" style={{background:lot.color}} />{lot.label} · {lot.model}
          </label>)}
          {!preset && !lots.some(lot=>lot.specs.width&&lot.specs.height) && <p className="text-sm text-zinc-400">Configurează dimensiunile unui lot înainte de calcul.</p>}
        </fieldset>
        {useNova && <div className="rounded-xl border border-brand/30 p-4 text-sm">
          <strong>LED P3.9 Nova · 500 × 1000 mm · 0,5 m²/cabinet</strong>
          <p>36 cabinete · 18 m² · 6 flightcase-uri × 6 cabinete (3 m²/case).</p>
          <p>Stoc operațional {format.format(model.stock_quantity)} m². Calculul pe model nu atribuie serii sau containere. Confirmă fizic înainte de încărcare.</p>
          {Number(model.catalog_quantity)!==nova.count*cabinetArea && <p role="alert">Cantitatea din catalog diferă de configurația nominală.</p>}
          {rate ? <p>{formatMoney(rate.amount_bani)} / m² · {rate.conditions}</p> :
            <Link href={"/gestiune?sectiune=tarife&pozitie="+model.id} className="text-brand">Tarif activ pe m² neconfigurat → Verifică tarifele</Link>}
        </div>}
        <div className={fields}>
          <div><TextField name="width" title="Lățime solicitată (m)" value={args.width} />
            {args.width!==undefined&&!w&&<p role="alert" className="text-sm text-brand">Introdu o lățime între 0,001 și 50 m.</p>}</div>
          <div><TextField name="height" title="Înălțime solicitată (m)" value={args.height} />
            {args.height!==undefined&&!h&&<p role="alert" className="text-sm text-brand">Introdu o înălțime între 0,001 și 50 m.</p>}</div>
          <Label title="Orientare"><select name="rotate" className={field} defaultValue={args.rotate??"0"}>
            <option value="0">Conform fișei</option><option value="1">Rotire 90° dacă lotul o permite</option></select></Label>
        </div>
        <button className={primary}>Calculează</button>
        <details open={args.check==="1"}>
          <summary className="cursor-pointer">Verifică disponibilitatea pentru o perioadă</summary>
          <div className={fields+" mt-3"}>
            <TextField name="starts" title="Început (ora României)" type="datetime-local" value={starts} />
            <DurationFields title="Durata rezervării" name="duration" value={Number.isSafeInteger(minutes)?minutes:240} />
            <button className={secondary} name="check" value="1">Verifică disponibilitatea</button>
          </div>
          {args.check==="1"&&!interval&&<p role="alert" className="mt-2 text-sm text-brand">Alege data și ora de început și o durată mai mare de zero.</p>}
        </details>
      </form>
      {(useNova || selected.length>0) && !matches && <p role="alert" className="mt-4 text-brand">Geometria, rezoluția sau orientarea diferă. Alege loturi care permit aceeași configurație fizică.</p>}
      {availability?.error && <p role="alert" className="mt-4 text-brand">Intervalul nu a putut fi verificat.</p>}
      {exceptions.length>0 && <ul className="my-4 text-sm text-brand">{exceptions.map(item=><li key={item}>{item}</li>)}</ul>}
      {variants.length>0 && <p className="my-4 text-sm text-zinc-400">Suprafață solicitată {format.format(w*h/1e6)} m².</p>}
      <div className="grid gap-3 xl:grid-cols-2">{variants.map(variant=>{
        const stock=selectCabinets(available,variant.count);
        const width=variant.columns, height=variant.rows;
        const weights=stock.selected.length===variant.count
          ? stock.selected.map(cabinet=>lots.find(lot=>lot.id===cabinet.lot)?.specs) : [];
        const total=(key:"kg"|"watts"|"maxWatts")=>{
          if (weights.length && weights.every(entry=>entry?.[key]!=null)) return format.format(weights.reduce((sum,entry)=>sum+(entry?.[key]??0),0));
          const value=spec?.[key];
          return value!=null && selected.every(lot=>lot.specs[key]===value) ? format.format(value*variant.count) : "neconfigurat";
        };
        return <article className="rounded-xl border border-white/10 p-4" key={width+"x"+height}>
          <h3 className="font-semibold">{format.format(variant.mmX/1000)} × {format.format(variant.mmY/1000)} m · {format.format(variant.area)} m²</h3>
          <div aria-label={`Ecran cu ${width} coloane și ${height} rânduri`} role="img"
            className="my-3 max-h-56 w-full rounded-md border border-brand/60 bg-brand/10"
            style={{aspectRatio:`${variant.mmX}/${variant.mmY}`,backgroundImage:"linear-gradient(to right,#D4AF37 1px, transparent 1px),linear-gradient(to bottom,#D4AF37 1px, transparent 1px)",backgroundSize:`${100/width}% ${100/height}%`}} />
          <p className="text-sm">{width} × {height} cabinete · Total {variant.count} · {variant.exact?"Dimensiune exactă":"Dimensiune alternativă"}</p>
          <p className="text-sm text-zinc-300">Rezoluție {variant.widthPx&&variant.heightPx?`${variant.widthPx} × ${variant.heightPx}`:"neconfirmată"} · Raport {variant.ratio}</p>
          {!useNova && <p className="text-sm text-zinc-300">Minimum flightcase-uri {variant.minimum??"neconfigurat"}</p>}
          {!useNova && <p className="text-sm text-zinc-300">Greutate {total("kg")} kg · Consum {total("watts")} W · Maxim {total("maxWatts")} W</p>}
          {selected.length>0&&<Link className={secondary+" mt-3"} href={"/gestiune/oferte/noua?"+new URLSearchParams({
            led:selected[0].id,width:String(variant.mmX),height:String(variant.mmY),rotate:rotated?"1":"0",
          })}>Adaugă într-o ofertă</Link>}
          {useNova && <div className="mt-3 text-sm text-brand">
            <p>Facturare · {format.format(variant.area)} m²{rate && " · "+formatMoney(Math.round(rate.amount_bani*variant.area))+" / perioadă standard"}</p>
            <p>Transport · {variant.minimum} din 6 flightcase-uri</p>
            {variant.count>nova.count && <p>Depășește sistemul de 36 de cabinete.</p>}
            {interval && <p>{free===null ? "Interval neverificat" : (free>=variant.count?"Disponibil":"Stoc insuficient")+" · "+free+" cabinete libere conform rezervărilor în m²"}</p>}
          </div>}
          {interval && !useNova && <p className="text-sm text-zinc-300">Cabinete individuale libere {available.length} · Flightcase-uri selectate {stock.cases} ·
            Cabinete fără container {stock.loose} · Rămân {stock.remaining}</p>}
          {!useNova && interval && stock.selected.length===variant.count && variant.count<=500 && <form action={saveTechnicalLot} className="mt-4 grid gap-2">
            <input type="hidden" name="operation" value="reserve" /><input type="hidden" name="starts" value={starts} />
            <input type="hidden" name="minutes" value={minutes} /><input type="hidden" name="columns" value={width} /><input type="hidden" name="rows" value={height} />
            <input type="hidden" name="rotate" value={rotated?"1":"0"} />{stock.selected.map(cabinet=><input key={cabinet.id} type="hidden" name="units" value={cabinet.id} />)}
            <Label title="Proiect"><select name="project" className={field} required defaultValue=""><option value="">Alege proiectul</option>
              {production?.data?.projects.filter(project=>["planned","confirmed"].includes(project.status)).map(project=><option key={project.id} value={project.id}>{project.title}</option>)}</select></Label>
            {exceptions.length>0 && <Notes name="exception" title="Aprobă explicit excepția și consemnează motivul" />}
            <button className={primary}>Rezervă configurația</button>
          </form>}
        </article>;
      })}</div>
    </section>
    <section className={panel}>
      <h2 className="text-xl font-semibold">Loturi de fabricație și achiziție</h2>
      {acquisitions.map(acquisition=>{
        const saved=lots.find(lot=>lot.id===acquisition.id);
        return <details key={acquisition.id} className="mt-3 border-t border-white/10 py-3">
          <summary className="cursor-pointer">{saved?.label??"Configurează lotul"} · {acquisition.label}</summary>
          <form action={saveTechnicalLot} className={fields+" mt-4"}>
            <input type="hidden" name="operation" value="save" /><input type="hidden" name="id" value={acquisition.id} />
            <TextField name="label" title="Denumire lot" value={saved?.label} max={150} required />
            <TextField name="maker" title="Producător" value={saved?.maker} max={150} />
            <TextField name="factory" title="Lot fabricație" value={saved?.factory_batch} max={150} />
            <Label title="Marcaj colorat"><input type="color" className={field} name="color" defaultValue={saved?.color??"#D4AF37"} /></Label>
            {Object.entries(properties).map(([key,title])=><TextField name={key} key={key} title={title}
              value={String(saved?.specs[key as keyof CabinetSpec]??"")} max={250} />)}
            <Check title="Permite montajul la 90°" name="rotate" checked={saved?.specs.rotate} />
            <Notes name="notes" title="Observații tehnice și referințe de documentație" value={saved?.notes} max={4000} />
            <button className={secondary}>Salvează lotul tehnic</button>
          </form>
        </details>;
      })}
      {!acquisitions.length && <p className="mt-2 text-sm text-zinc-400">Creează un lot din Achiziții și logistică.</p>}
    </section>
    {lots.length>1 && <section className={panel}><h2 className="text-xl font-semibold">Compatibilitate între loturi</h2>
      <form action={saveTechnicalLot} className={fields+" mt-4"}>
        <input type="hidden" name="operation" value="pair" />
        {["id","partner"].map((key,i)=><Label key={key} title={i?"Al doilea lot":"Primul lot"}><select name={key} required className={field} defaultValue="">
          <option value="">Alege lotul</option>{lots.map(lot=><option key={lot.id} value={lot.id}>{lot.label}</option>)}</select></Label>)}
        <Label title="Rezultat"><select name="status" className={field} defaultValue="unchecked">{Object.entries(statusLabels).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></Label>
        <Notes name="notes" title="Condiții sau observații" />
        <button className={secondary}>Salvează compatibilitatea</button>
      </form>
    </section>}
    {plans.length>0 && <section className={panel}><h2 className="text-xl font-semibold">Configurații rezervate</h2>
      <ul className="mt-3 divide-y divide-white/10">{plans.map(plan=><li key={plan.id} className="py-2">
        {production?.data?.projects.find(project=>project.id===plan.project_id)?.title ?? "Configurație LED"} · {String(plan.snapshot.columns)} × {String(plan.snapshot.rows)} cabinete
        {plan.approved_exception && <p className="text-sm text-brand">Excepție consemnată · {plan.approved_exception}</p>}
      </li>)}</ul>
    </section>}
  </main>;
}
