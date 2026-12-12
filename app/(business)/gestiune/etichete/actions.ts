"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { requireBusinessAdmin } from "@/lib/business/server";
import { unitUuid } from "@/lib/business/units";

export async function generateExistingUnits(form: FormData) {
  const db=await requireBusinessAdmin(true);
  const model=String(form.get("model")??"");
  const all=form.get("allModels")==="1";
  if (!all&&!unitUuid.test(model)) redirect("/gestiune/etichete?stare=invalid");
  const inventory=db.from("business_inventory").select("id,catalog_quantity").eq("asset_register",true).eq("asset_qr",true)
    .eq("archived",false).eq("stock_unit","piece");
  const [items,physical]=await Promise.all([
    all?inventory:inventory.eq("id",model),
    db.rpc("business_units",{p_operation:"list",p_data:{}}),
  ]);
  if (items.error || physical.error || !items.data?.length) {
    redirect("/gestiune/etichete?stare=invalid");
  }
  const counts=new Map<string,number>();
  for (const unit of physical.data?.units??[]) if (!unit.additional) counts.set(unit.inventory_id,(counts.get(unit.inventory_id)??0)+1);
  let failed=false;
  for (const item of items.data) {
    const quantity=Math.min(500,Math.floor(Number(item.catalog_quantity))-(counts.get(item.id)??0));
    if (quantity<=0) continue;
    const result=await db.rpc("business_logistics",{p_operation:"register",p_data:{id:randomUUID(),mode:"existing",model:item.id,quantity,series:[],packing:[],conversion:1}});
    if (result.error) failed=true;
  }
  redirect("/gestiune/etichete?stare="+(failed?"partial":"salvat"));
}
