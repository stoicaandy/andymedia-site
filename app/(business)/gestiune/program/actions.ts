"use server";

import { redirect } from "next/navigation";
import { businessClient } from "@/lib/business/server";
import { unitUuid } from "@/lib/business/units";

export async function confirmTechnicalMovement(form:FormData) {
  const db=await businessClient(true);
  if (!db) redirect("/gestiune/autentificare");
  const id=String(form.get("id")??"");
  const project=String(form.get("project")??"");
  const operation=String(form.get("operation")??"");
  const detail=String(form.get("detail")??"").trim();
  if (!unitUuid.test(id)||!unitUuid.test(project)||!["loaded","returned","fault"].includes(operation)||detail.length>2500) {
    redirect("/gestiune/program?stare=invalid");
  }
  const visible=await db.rpc("business_staff",{p_operation:"scan",p_data:{id}});
  const entry=visible.data?.scans?.find(item=>item.project_id===project);
  if (!entry || (entry.container&&operation==="fault")) redirect("/gestiune/program?stare=invalid");
  const result=await db.rpc(entry.container?"business_logistics":"business_units",{
    p_operation:operation,p_data:{id,project,detail},
  });
  redirect("/gestiune/program?qr="+id+"&stare="+(result.error?"invalid":"salvat"));
}