"use client";
import { useState } from "react";
import { field, fields, Label, secondary } from "../ui";

type Row = { key: number; quantity: string; type: string; label: string };
export default function PackingEditor({types,boxes}:{types:string[];boxes:{id:string;code:string;label:string}[]}) {
  const [rows,setRows]=useState<Row[]>([]);
  function update(key:number,change:Partial<Row>) {
    setRows(current=>current.map(row=>row.key===key?{...row,...change}:row));
  }
  return <fieldset className="grid gap-3 rounded-xl border border-white/10 p-4">
    <legend className="px-2 text-sm text-zinc-300">Împachetare opțională</legend>
    <input type="hidden" name="packingRows" value={JSON.stringify(rows.map(({quantity,type,label})=>({quantity,type,label})))} />
    {rows.map(row=><div key={row.key} className={fields+" border-b border-white/10 pb-3"}>
      <Label title="Cantitate în container"><input className={field} type="number" min={1} max={500} required value={row.quantity}
        onChange={event=>update(row.key,{quantity:event.target.value})} /></Label>
      <Label title="Tip"><select className={field} value={row.type} onChange={event=>update(row.key,{type:event.target.value,label:""})}>
        {types.map(type=><option key={type}>{type}</option>)}
        {boxes.length>0 && <option value="existent">Container existent</option>}
      </select></Label>
      {row.type==="existent" ? <Label title="Container"><select className={field} value={row.label} required onChange={event=>update(row.key,{label:event.target.value})}>
        <option value="">Alege containerul</option>{boxes.map(box=><option key={box.id} value={box.id}>{box.code} · {box.label}</option>)}
      </select></Label> : <Label title="Denumire container"><input className={field} value={row.label} maxLength={160} required
        onChange={event=>update(row.key,{label:event.target.value})} /></Label>}
      <button className={secondary} type="button" onClick={()=>setRows(current=>current.filter(item=>item.key!==row.key))}>Elimină rândul</button>
    </div>)}
    <button className={secondary} type="button" disabled={!types.length || rows.length>=100} onClick={()=>setRows(current=>[
      ...current,{key:(current.at(-1)?.key??0)+1,quantity:"1",type:types[0],label:""},
    ])}>Adaugă container în lot</button>
  </fieldset>;
}