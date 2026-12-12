"use client";

import { useActionState } from "react";
import { Check, field, fields, Label, primary } from "../ui";
import { registerQuickEquipment } from "./actions";

export default function QuickEquipment({id,categories}:{id:string;categories:{_id:string;title:string}[]}) {
  const [state,action,pending] = useActionState(registerQuickEquipment,{errors:{},values:{}});
  const message=(key:string)=>state.errors?.[key]&&<span id={key+"-error"} role="alert" className="text-sm text-brand">{state.errors[key]}</span>;
  return <form action={action} className={fields+" mt-4"} noValidate>
    <input type="hidden" name="id" value={id} />
    <Label title="Denumire"><input className={field} name="title" defaultValue={state.values?.title} maxLength={200} aria-describedby="title-error" />{message("title")}</Label>
    <Label title="Categorie (opțional)"><select className={field} name="categoryId" defaultValue={state.values?.categoryId??""} aria-describedby="categoryId-error">
      <option value="">Fără categorie</option>{categories.map(category=><option key={category._id} value={category._id}>{category.title}</option>)}
    </select>{message("categoryId")}</Label>
    <Label title="Cantitate"><input className={field} name="quantity" inputMode="numeric" defaultValue={state.values?.quantity??"1"} aria-describedby="quantity-error" />{message("quantity")}</Label>
    <Check name="internal" title="Doar pentru uz intern" checked={state.values?.internal==="1"} />
    <button className={primary} disabled={pending}>{pending?"Se salvează…":"Salvează și generează unitățile"}</button>
    {message("form")}
  </form>;
}
