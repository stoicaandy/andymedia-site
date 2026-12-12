"use server";

import { redirect } from "next/navigation";
import { requireBusinessAdmin } from "@/lib/business/server";
import { parseDuration } from "@/lib/business/duration";
import { parseDecimal } from "@/lib/business/money";

export async function saveQuickEvent(_state: {values?: Record<string,string>; errors?: Record<string,string>},form: FormData) {
  const db=await requireBusinessAdmin(true);
  const values=Object.fromEntries(["title","day","time","location","phone","notes","agreed","received"].map(key=>[key,String(form.get(key)??"").trim()]));
  values.completed=form.has("completed")?"1":"";
  const id=String(form.get("id")??"");
  const errors: Record<string,string>={};
  if (!values.title || values.title.length>250) errors.title="Introdu denumirea evenimentului, până la 250 de caractere.";
  if (values.day&&!/^\d{4}-\d{2}-\d{2}$/.test(values.day)) errors.day="Verifică data evenimentului.";
  if (values.time&&(!values.day||!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(values.time))) errors.time="Pentru a salva ora (de exemplu 18:30), alege și data.";
  const money=(key:string)=>{
    const parsed=values[key]?parseDecimal(values[key],2,1_000_000_000):null;
    if(values[key]&&parsed===null) errors[key]="Introdu o sumă în lei, de exemplu 1200,50.";
    return parsed;
  };
  const agreed=money("agreed"),received=money("received");
  if (Object.keys(errors).length) return {values,errors};
  const {data,error}=await db.rpc("business_event_save",{p_data:{
    ...values,id,agreed,received,completed:values.completed==="1",
  }});
  if (error||!data) {
    const message=error?.message??"";
    const conflict=message.includes("Equipment")||message.includes("Assigned unit")?"Echipamentele rezervate nu sunt disponibile la noua dată.":
      message.includes("Crew")?"Un tehnician sau un vehicul este indisponibil la noua dată.":
      "Fișa are deja alocări. Păstrează sau selectează o dată.";
    return {values,errors:{form:error?.code==="23514"?conflict+" Data și alocările existente au rămas salvate.":"Fișa nu a putut fi salvată. Verifică valorile introduse."}};
  }
  redirect("/gestiune/productie?id="+data+"&stare=salvat");
}

export async function makeEventFromQuote(form:FormData) {
  const db=await requireBusinessAdmin(true);
  const quote=String(form.get("quote")??"");
  const result=await db.rpc("business_event_from_quote",{p_quote:quote});
  if (!result.data) redirect("/gestiune/oferte/"+encodeURIComponent(quote)+"?stare=eroare");
  redirect("/gestiune/productie?id="+result.data+"&stare=salvat");
}

export async function reserveEventDay(form:FormData) {
  const db=await requireBusinessAdmin(true);
  const id=String(form.get("id")??"");
  const item=String(form.get("item")??"");
  const quantity=parseDecimal(String(form.get("quantity")??""),3,1_000_000_000);
  const destination="/gestiune/productie?id="+encodeURIComponent(id)+"&stare=";
  if (!quantity) redirect(destination+"invalid");
  const result=await db.rpc("business_reserve_event_day",{p_project:id,p_item:item,p_quantity:quantity/1000});
  redirect(destination+(result.error?.code==="23514"?"stoc":result.error?"invalid":"salvat"));
}

export async function saveEventResource(form:FormData) {
  const db=await requireBusinessAdmin(true);
  const data=Object.fromEntries(["project","person","vehicle","original","replace","operation","name","phone","duty"].map(key=>[key,String(form.get(key)??"").trim()]));
  const destination="/gestiune/productie?id="+encodeURIComponent(data.project)+"&echipa=1&stare=";
  const feeRaw=String(form.get("fee")??"");
  const fee=feeRaw?parseDecimal(feeRaw,2,1_000_000_000):null;
  if ((feeRaw&&fee===null)||data.name.length>150||data.phone.length>40||data.duty.length>150) redirect(destination+"echipa-date#echipa");
  if (data.operation==="assign"&&data.name) data.person="";
  const result=await db.rpc("business_event_resource",{p_data:{...data,fee}});
  redirect(destination+(result.error?.code==="23514"?"echipa-conflict":result.error?"echipa-date":"salvat")+"#echipa");
}

export async function saveProduction(form: FormData) {
  const db = await requireBusinessAdmin(true);
  const read = (key: string) => String(form.get(key) ?? "").trim();
  const operation = read("operation");
  const starts = read("starts");
  const id = read("id");
  const where = "/gestiune/productie" + (id ? "?id=" + encodeURIComponent(id) + "&" : "?");
  const invalid = () => redirect(where + "stare=invalid");
  const minutes = parseDuration(read("durationHours"), read("durationMinutes"));
  if (["reserve", "project", "schedule"].includes(operation) &&
    (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(starts) || !minutes || !Number.isInteger(minutes))) invalid();
  const money = (key: string) => {
    const raw = read(key);
    const value = raw ? parseDecimal(raw, 2, 1_000_000_000) : null;
    if (raw && value === null) invalid();
    return value;
  };
  if (!["supplier", "project", "status", "budget", "fee", "cost", "payment", "schedule", "reserve", "release"].includes(operation)) invalid();
  const quantity = parseDecimal(read("quantity"), 3, 1_000_000_000);
  if (operation === "reserve" && !quantity) invalid();
  const { error } = await db.rpc("business_production", {
    p_operation: operation,
    p_data: {
      id, category:read("category")||null, reference:read("reference")||null, paid:money("paid"),mirror:read("mirror"), assignment:read("assignment"), supplier: read("supplier"), name: read("name"), contact: read("contact"), specialties: read("specialties"),
      starts, minutes, title: read("title"), quote: read("quote"), location: read("location"),
      revenue: money("revenue") ?? 0, logistics: read("logistics"), status: read("status"),
      label: read("label"), kind: read("kind"), estimated: money("estimated") ?? 0, actual: money("actual"), amount: money("amount"),
      item: read("item"), quantity: quantity ? quantity / 1000 : null, reservation: read("reservation"), cost: read("cost"),
    },
  });
  redirect(where + "stare=" + (error?.code === "23505" ? "duplicat" : error?.code === "23514" && operation === "reserve" ? "stoc" : error ? "invalid" : "salvat"));
}
