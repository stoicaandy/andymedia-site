"use client";

import { useState, type FormEvent, type ReactNode } from "react";

export default function RateListForm({endpoint,className,children}:{endpoint:string;className:string;children:ReactNode}) {
  const [error,setError]=useState("");
  const [pending,setPending]=useState(false);
  async function submit(event:FormEvent<HTMLFormElement>) {
    const form=event.currentTarget;
    const submitter=(event.nativeEvent as SubmitEvent).submitter;
    const data=new FormData(form,submitter);
    event.preventDefault();
    if (pending) return;
    const preview=String(data.get("operation")).startsWith("preview");
    const tab=preview?window.open("about:blank","_blank"):null;
    if (tab) tab.opener=null;
    setPending(true);
    setError("");
    try {
      const response=await fetch(endpoint,{method:"POST",body:data});
      if (!response.ok) {
        tab?.close();
        setError(await response.text() || "Lista nu a putut fi generată. Verifică sesiunea.");
      } else if (preview) {
        const url=URL.createObjectURL(await response.blob());
        if (tab) tab.location.href=url;
        else window.location.href=url;
        window.setTimeout(()=>URL.revokeObjectURL(url),120000);
      } else if (response.redirected) window.location.assign(response.url);
    } catch {
      tab?.close();
      setError("Conexiunea a fost întreruptă. Datele au rămas în formular. Încearcă din nou.");
    } finally {setPending(false);}
  }
  return <form action={endpoint} method="post" className={className} noValidate onSubmit={submit}>
    {children}
    {pending&&<p role="status" className="mt-3 text-sm text-brand">Se pregătește lista…</p>}
    {error&&<p role="alert" className="mt-3 text-sm text-brand">{error}</p>}
  </form>;
}
