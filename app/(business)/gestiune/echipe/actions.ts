"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { requireBusinessAdmin, businessClient } from "@/lib/business/server";
import { parseDuration } from "@/lib/business/duration";
import { parseDecimal } from "@/lib/business/money";
import { unitUuid } from "@/lib/business/units";

export async function saveCustody(form: FormData) {
  const db = await requireBusinessAdmin(true);
  const [operation,id] = String(form.get("resource")).split(":");
  const person = String(form.get("person") ?? "");
  const valid = unitUuid.test(id ?? "") && (operation === "return" ||
    (["vehicle","unit"].includes(operation) && unitUuid.test(person)));
  const saved = valid && !(await db.rpc("business_custody", {
    p_operation: operation, p_data: { id, person },
  })).error;
  redirect("/gestiune/echipe?custodie=1&stare=" + (saved ? "salvat" : "invalid") + "#custodie");
}

export async function saveStaff(form:FormData) {
  const db=await businessClient(true);
  if (!db) redirect("/gestiune/autentificare");
  const read=(key:string)=>String(form.get(key)??"").trim();
  const operation=read("operation");
  const section=read("view")==="mine"?"/gestiune/program":"/gestiune/echipe";
  const fail=(state="invalid"):never=>redirect(section+"?stare="+state);
  const optionalId=(value:string)=>!value||unitUuid.test(value);
  if (!["person","vehicle","assign","trip","absence","respond","cash","revoke"].includes(operation) ||
      !["id","person","vehicle","project","account"].every(key=>optionalId(read(key)))) fail();
  const minutes=parseDuration(read("durationHours"),read("durationMinutes"));
  if (minutes!==null && (!minutes||!Number.isSafeInteger(minutes))) fail();
  if (read("starts") && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(read("starts"))) fail();
  const money=(key:string)=>{
    const text=read(key);
    const value=text?parseDecimal(text,2,1_000_000_000):null;
    if (text && value===null) fail();
    return value;
  };
  const details=Object.fromEntries(["vin","owner","year","purchaseDate","purchaseCost","odometer","capacity","payload","dimensions",
    "rca","casco","itp","rovinieta","service","repairs","tyres","fuel","maintenanceCost","notes"].map(key=>[key,read(key).slice(0,2000)]));
  const {error}=await db.rpc("business_staff",{p_operation:operation,p_data:{
    id:read("id"),person:read("person"),vehicle:read("vehicle"),project:read("project"),account:read("account"),
    name:read("name"),contact:read("contact"),specialties:read("specialties").split(",").filter(Boolean),access:read("access"),
    ownFinances:form.has("ownFinances"),logistics:read("role")==="logistics",notes:read("notes"),title:read("title"),plate:read("plate"),technical:read("technical"),details,
    duty:read("duty"),instructions:read("instructions"),starts:read("starts"),minutes,status:read("status")||null,fee:money("fee"),
    amount:money("amount"),kind:read("kind"),label:read("label"),
  }});
  if (error) fail(error.code==="23505"&&operation==="cash"?"duplicat":error.code==="23514"?"conflict":"invalid");
  redirect(section+"?stare=salvat");
}

export async function createStaffFeed(_state:{url?:string;error?:string},form:FormData):Promise<{url?:string;error?:string}> {
  const db=await businessClient(true);
  if (!db) return {error:"Sesiunea nu este disponibilă."};
  const scope=String(form.get("scope")??"");
  const person=String(form.get("person")??"");
  const token=randomBytes(32).toString("hex");
  if (!["all","confirmed","person"].includes(scope)||(scope==="person"&&!unitUuid.test(person))) return {error:"Alege calendarul și persoana."};
  const {error}=await db.rpc("business_staff",{p_operation:"feed",p_data:{scope,person:scope==="person"?person:null,token}});
  if (error) return {error:"Calendarul nu a putut fi autorizat."};
  return {url:"/gestiune/calendar/abonament/"+token};
}
