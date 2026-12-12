"use client";

import { useState, type ReactNode } from "react";

export default function FieldLabel({title,children}:{title:string;children:ReactNode}) {
  const [message,setMessage]=useState("");
  return <label className="grid min-w-0 content-start gap-1.5 text-sm text-zinc-300"
    onChange={()=>setMessage("")}
    onInvalid={event=>{
      const input=event.target;
      if (!(input instanceof HTMLInputElement || input instanceof HTMLSelectElement || input instanceof HTMLTextAreaElement)) return;
      event.preventDefault();
      const v=input.validity;
      const name=title.trim();
      setMessage(v.customError?input.validationMessage:
        v.valueMissing?(input instanceof HTMLSelectElement?"Alege o opțiune pentru „"+name+"”.":"Completează „"+name+"”."):
        v.typeMismatch&&input instanceof HTMLInputElement&&input.type==="email"?"Introdu o adresă de e-mail validă.":
        v.rangeUnderflow&&input instanceof HTMLInputElement?"Valoarea minimă este "+input.min+".":
        v.rangeOverflow&&input instanceof HTMLInputElement?"Valoarea maximă este "+input.max+".":
        v.stepMismatch?"Introdu o valoare care respectă pasul câmpului.":
        v.badInput?"Introdu un număr sau o dată validă pentru acest câmp.":"Verifică formatul câmpului „"+name+"”.");
      if (input.form?.querySelector("input:invalid, select:invalid, textarea:invalid")===input) {
        for(let container=input.closest("details");container;container=container.parentElement?.closest("details")??null) container.open=true;
        input.focus();
      }
    }}>
    <span>{title}</span>{children}
    {message&&<span className="text-sm text-brand" role="alert">{message}</span>}
  </label>;
}
