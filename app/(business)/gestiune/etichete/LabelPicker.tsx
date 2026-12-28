"use client";

import { labelFormats, defaultLabel } from "@/lib/business/units";
import { useState } from "react";
import { field, fields, Label, panel, primary, secondary } from "../ui";

type Row={id:string;title:string;code:string;stockCode?:string|number;category:string;model:string;lot:string;container:string};
const filters={category:"Categorie",model:"Model",lot:"Lot",container:"Container"} as const;
const path="/gestiune/unitati/etichete";

export default function LabelPicker({rows}:{rows:Row[]}) {
  const [search,setSearch]=useState("");
  const [filter,setFilter]=useState<Partial<Record<keyof typeof filters,string>>>({});
  const [chosen,setChosen]=useState<string[]>([]);
  const keys=Object.keys(filters) as (keyof typeof filters)[];
  const query=search.trim().toLocaleLowerCase("ro");
  const visible=rows.filter(row=>[row.title,row.code,row.stockCode].some(value=>String(value??"").toLocaleLowerCase("ro").includes(query))
    && keys.every(key=>!filter[key] || row[key]===filter[key]));
  return <form className={panel} action={path} method="post" target="_blank">
    <div className={fields}>
      <Label title="Caută după denumire sau număr de inventar"><input className={field} value={search} onChange={event=>setSearch(event.target.value)} /></Label>
      {keys.map(key=><Label title={filters[key]} key={key}><select className={field} value={filter[key]??""}
        onChange={event=>setFilter({...filter,[key]:event.target.value})}>
        <option value="">Toate</option>{[...new Set(rows.map(row=>row[key]).filter(Boolean))].sort().map(value=><option key={value}>{value}</option>)}
      </select></Label>)}
      <Label title="Dimensiune etichetă"><select name="format" className={field} defaultValue={defaultLabel}>
            {labelFormats.map(size=><option key={size} value={size}>{size.replace("x"," × ")} mm{size===defaultLabel?" · standard":""}</option>)}
      </select></Label>
    </div>
    <div className="my-4 flex flex-wrap items-center gap-2">
      <button type="button" className={secondary} onClick={()=>setChosen(rows.map(row=>row.id))}>Selectează toate</button>
      <button type="button" className={secondary} onClick={()=>setChosen([...new Set([...chosen,...visible.map(row=>row.id)])])}>Selectează rezultatele</button>
      <button type="button" className={secondary} onClick={()=>setChosen([])}>Golește selecția</button>
      <span role="status">{chosen.length} selectate</span>
    </div>
    <ul className="max-h-96 divide-y divide-white/10 overflow-auto">
      {visible.map(row=><li key={row.id}><label className="flex min-h-11 items-center gap-3 p-2">
        <input type="checkbox" className="accent-brand" checked={chosen.includes(row.id)} onChange={event=>setChosen(
          event.target.checked?[...chosen,row.id]:chosen.filter(id=>id!==row.id))} />
        <span>{row.code} · {row.title}{row.lot&&" · "+row.lot}{row.container&&row.container!==row.title&&" · "+row.container}</span>
      </label></li>)}
    </ul>
    {!visible.length&&<p className="my-2 text-zinc-400">Nu există etichete pentru această selecție.</p>}
    {chosen.length===rows.length&&rows.length>0?<input type="hidden" name="all" value="1" />:chosen.map(id=><input key={id} type="hidden" name="id" value={id} />)}
    <div className="mt-4 flex flex-wrap gap-2">
      <button className={secondary} disabled={!chosen.length} name="inline" value="1">Previzualizează</button>
      <button className={primary} disabled={!chosen.length}>Generează PDF</button>
      <button className={secondary} disabled={!chosen.length} name="inline" value="1">Deschide pentru imprimare</button>
    </div>
    <p className="mt-2 text-sm text-zinc-400">În previzualizarea PDF, apasă Imprimă și alege scala 100%.</p>
  </form>;
}
