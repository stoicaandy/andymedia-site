"use server";

import { redirect } from "next/navigation";
import { requireBusinessAdmin } from "@/lib/business/server";
import { unitUuid } from "@/lib/business/units";

export async function saveAssetFlags(form:FormData) {
  const db=await requireBusinessAdmin(true);
  const read=(key:string)=>String(form.get(key)??"").trim();
  const id=read("id");
  if (!unitUuid.test(id)) redirect("/gestiune/patrimoniu?stare=invalid");
  const rental=read("kind")==="rental" && form.has("rentable");
  const {error}=await db.rpc("business_asset_flags",{p_id:id,p_data:{
    kind:read("kind"),ownerType:read("ownerType"),owner:read("owner"),
    ...Object.fromEntries(["register","qr","reservable","rentable","quotes","rates","public","internal"].map(key=>[key,form.has(key) && (rental || !["quotes","rates","rentable","public"].includes(key))])),
  }});
  redirect("/gestiune/patrimoniu?id="+id+"&stare="+(error?"invalid":"salvat"));
}
