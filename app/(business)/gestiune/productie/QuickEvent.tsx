"use client";

import { useActionState } from "react";
import { field, fields, Label, primary } from "../ui";
import { saveQuickEvent } from "./actions";

export default function QuickEvent({id,initial={}}:{id?:string;initial?:Record<string,string>}) {
  const [state,action,pending]=useActionState(saveQuickEvent,{errors:{},values:{}});
  const values={...initial,...state.values};
  const message=(key:string)=>state.errors?.[key]&&<span role="alert" id={"event-"+key} className="text-sm text-brand">{state.errors[key]}</span>;
  return <form action={action} className="mt-4 grid gap-3" noValidate lang="ro-RO">
    {id&&<input type="hidden" name="id" value={id} />}
    <div className={fields}>
      <Label title="Denumire"><input className={field} name="title" defaultValue={values.title} maxLength={250} aria-describedby="event-title" />{message("title")}</Label>
      <Label title="Telefon"><input type="tel" className={field} name="phone" defaultValue={values.phone} maxLength={40} /></Label>
      <Label title="Data, dacă o cunoști"><input className={field} type="date" name="day" defaultValue={values.day} aria-describedby="event-day" />{message("day")}</Label>
      <Label title="Ora de început (HH:mm)"><input className={field} name="time" defaultValue={values.time} placeholder="18:00" maxLength={5} aria-describedby="event-time" />{message("time")}</Label>
      <Label title="Locație"><input className={field} name="location" defaultValue={values.location} maxLength={300} /></Label>
      <Label title="Mențiuni și servicii suplimentare"><textarea className={field} name="notes" defaultValue={values.notes} maxLength={3000} /></Label>
    </div>
    <details><summary className="cursor-pointer">Suma convenită și încasările</summary>
      <div className={fields+" mt-3"}>
        <Label title="Sumă convenită (RON)"><input className={field} name="agreed" inputMode="decimal" defaultValue={values.agreed} />{message("agreed")}</Label>
        {!id&&<Label title="Sumă încasată (RON)"><input className={field} name="received" inputMode="decimal" defaultValue={values.received} />{message("received")}</Label>}
      </div>
    </details>
    {!id&&<label className="flex items-center gap-2"><input type="checkbox" name="completed" defaultChecked={values.completed==="1"} /> Eveniment deja efectuat</label>}
    <button className={primary} disabled={pending}>{pending?"Se salvează…":"Salvează fișa"}</button>
    {message("form")}
  </form>;
}
