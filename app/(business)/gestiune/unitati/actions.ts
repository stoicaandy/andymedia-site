"use server";

import { redirect } from "next/navigation";
import { requireBusinessAdmin } from "@/lib/business/server";
import { parseDecimal } from "@/lib/business/money";
import { unitUuid, unitsPath } from "@/lib/business/units";

export async function findUnit(form: FormData) {
  const db = await requireBusinessAdmin();
  const number=String(form.get("number")??"").trim();
  if (!number || number.length>75) redirect(unitsPath+"?stare=invalid");
  const unit=await db.rpc("business_units",{p_operation:"read",p_data:{number}});
  redirect(unit.data?.unit ? unitsPath+"?id="+unit.data.unit.id : unitsPath+"?stare=inexistent");
}

export async function saveUnit(form: FormData) {
  const db = await requireBusinessAdmin(true);
  const read = (key: string) => String(form.get(key) ?? "").trim();
  const id = read("id");
  const operation = read("operation");
  const target = id && unitUuid.test(id) ? `?id=${id}&` : "?";
  if (!["save","assign","loaded","returned","counted","fault","maintenance"].includes(operation) ||
      (operation !== "save" && !unitUuid.test(id))) redirect(unitsPath + target + "stare=invalid");
  const price = read("price");
  const bani = price ? parseDecimal(price,2,1_000_000_000) : null;
  if (price && bani === null) redirect(unitsPath + target + "stare=invalid");
  const result = await db.rpc("business_units", {
    p_operation: operation,
    p_data: {
      id, model: read("model"), number: read("number"), serial: read("serial"),
      purchase_date: read("purchase_date") || null, purchase_bani: bani,
      supplier_id: read("supplier") || null, warranty_until: read("warranty") || null,
      location: read("location"), notes: read("notes"), technical: read("technical"),
      additional: form.has("additional"), project: read("project"), reservation: read("reservation"),
      detail: read("detail"),
    },
  });
  const returnedId = result.data?.id;
  if (returnedId) redirect(unitsPath + `?id=${returnedId}&stare=salvat`);
  redirect(unitsPath + target + "stare=" + (result.error?.code === "23514" ? "rezervare" : "invalid"));
}

export async function changeUnitAvailability(form:FormData) {
  const db=await requireBusinessAdmin(true);
  const id=String(form.get("id")??"");
  const status=String(form.get("availability")??"");
  const reason=String(form.get("reason") || "fault");
  const note=String(form.get("detail")??"").trim();
  if (!unitUuid.test(id)) redirect(unitsPath+"?stare=invalid");
  if (!["available","unavailable"].includes(status)||note.length>2460) redirect(unitsPath+"?id="+id+"&stare=invalid");
  const result=await db.rpc("business_unit_state",{p_id:id,p_state:status==="available"?"ready":reason,p_note:note});
  redirect(unitsPath+"?id="+id+"&stare="+(result.error?(result.error.code==="23514"?"rezervare":"eroare"):"salvat"));
}
