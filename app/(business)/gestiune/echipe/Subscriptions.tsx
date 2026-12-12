"use client";

import { useActionState } from "react";
import { createStaffFeed } from "./actions";
import { field, Label, secondary } from "../ui";

export default function Subscriptions({people,person}:{people?:{id:string;name:string}[];person?:string}) {
  const [state,action,pending]=useActionState(createStaffFeed,{});
  return <form action={action} className="grid gap-3">
    {person ? <><input type="hidden" name="scope" value="person" /><input type="hidden" name="person" value={person} /></> :
      <><Label title="Calendar"><select name="scope" className={field}>
        <option value="all">Toate proiectele</option><option value="confirmed">Proiecte confirmate</option><option value="person">Program individual</option>
      </select></Label><Label title="Persoană pentru program individual"><select name="person" className={field}>
        <option value="">Alege persoana</option>{people?.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
      </select></Label></>}
    <button className={secondary} disabled={pending}>Generează sau înlocuiește abonamentul ICS</button>
    {state.error && <p role="alert">{state.error}</p>}
    {state.url && <div role="status" className="grid gap-2">
      <Label title="Adresa privată ICS"><input className={field} readOnly value={typeof window==="undefined"?state.url:window.location.origin+state.url}
        onFocus={event=>event.target.select()} /></Label>
      <p className="text-sm text-zinc-400">Copiază adresa în aplicația de calendar. Aplicația va actualiza programul la intervalele ei.</p>
    </div>}
  </form>;
}