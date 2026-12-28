import { requireBusinessAdmin } from "@/lib/business/server";
import { Notice, panel, secondary } from "../ui";
import { generateExistingUnits } from "./actions";
import LabelPicker from "./LabelPicker";
import Link from "next/link";

export const dynamic="force-dynamic";

export default async function LabelsPage({searchParams}:{searchParams:Promise<{stare?:string}>}) {
  const db=await requireBusinessAdmin();
  const [inventory,units,logistics,technical]=await Promise.all([
    db.from("business_inventory").select("id,title,category,inventory_number,stock_unit,catalog_quantity,asset_qr,asset_register,archived"),
    db.rpc("business_units",{p_operation:"list",p_data:{}}),
    db.rpc("business_logistics",{p_operation:"list",p_data:{}}),
    db.rpc("business_technical_lots",{p_operation:"list",p_data:{}}),
  ]);
  if ([inventory,units,logistics,technical].some(result=>result.error)) throw Error("Registrul de etichete nu a putut fi încărcat.");
  const models=new Map(inventory.data?.map(item=>[item.id,item]));
  const boxes=new Map(logistics.data?.containers?.map(box=>[box.id,box]));
  const members=new Map(logistics.data?.members?.map(item=>[item.unit_id,item.container_id]));
  const lots=new Map(technical.data?.lots?.map(item=>[item.id,item.label]));
  const baseCount=new Map<string,number>();
  const rows=(units.data?.units??[]).flatMap(unit=>{
    if (!unit.additional) baseCount.set(unit.inventory_id,(baseCount.get(unit.inventory_id)??0)+1);
    const model=models.get(unit.inventory_id);
    if (model?.asset_qr===false || model?.archived || unit.technical==="retired") return [];
    return [{id:unit.id,title:unit.title,code:unit.unit_number,stockCode:model?.inventory_number,
      category:model?.category??"",model:unit.title,lot:lots.get(unit.acquisition_id??"")??"",
      container:boxes.get(members.get(unit.id)??"")?.label??""}];
  });
  for (const box of boxes.values()) if (box.technical!=="retired") {
    rows.push({id:box.id,title:box.label,code:box.code,stockCode:undefined,category:"Containere logistice",model:box.type,
      lot:lots.get(box.acquisition_id??"")??"",container:box.label});
  }
  const missing=(inventory.data??[]).flatMap(item=>{
    const count=Math.floor(Number(item.catalog_quantity))-(baseCount.get(item.id)??0);
    return !item.archived && item.asset_qr && item.asset_register && item.stock_unit==="piece" && count>0 ? [{...item,count}] : [];
  });
  const state=(await searchParams).stare;
  return <main className="grid gap-5 p-4 sm:p-8">
    <h1 className="text-3xl font-semibold">Etichete QR</h1>
    <Notice state={state} />
    {state==="partial"&&<p role="alert" className="text-brand">Unele modele nu au putut fi individualizate. Lista de mai jos arată unitățile rămase. Poți relua generarea.</p>}
    <LabelPicker rows={rows} />
    <details className={panel} open={!rows.length}>
      <summary className="cursor-pointer">Stoc fără identificatori individuali ({missing.length} modele)</summary>
      {missing.length>0&&<form className="mt-3" action={generateExistingUnits}>
        <input type="hidden" name="allModels" value="1" />
        {missing.map(item=><input key={item.id} type="hidden" name={"missing-"+item.id} value={item.count}/>)}
        <label className="mb-3 block"><input required type="checkbox" name="confirmed" /> Am verificat fizic toate cantitățile de mai jos. Se creează cel mult 500 de unități per model, fără serii de producător.</label><button className={secondary}>Generează unitățile lipsă din stoc</button>
      </form>}
      <ul className="mt-3 divide-y divide-white/10">
        {missing.map(item=><li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <span>{item.inventory_number} · {item.title} · {item.count} fără etichetă</span>
          <form action={generateExistingUnits}><input type="hidden" name="model" value={item.id} />
            <input type="hidden" name={"missing-"+item.id} value={item.count}/>
            <label className="my-2 block">Bucăți verificate fizic <input className="w-24 rounded border border-white/30 p-2" required name="quantity" type="number" step={1} min={1} max={Math.min(500,item.count)} /></label>
            <label className="mb-2 block"><input type="checkbox" required name="confirmed" /> Confirm cantitatea și crearea codurilor QR</label>
            <button className={secondary}>Generează unitățile confirmate</button>
          </form>
        </li>)}
      </ul>
    </details>
    <Link href="/gestiune/logistica#adauga" className={secondary}>Adaugă echipament</Link>
  </main>;
}
