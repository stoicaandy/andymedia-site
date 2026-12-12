"use server";

import { redirect } from "next/navigation";
import { requireBusinessAdmin } from "@/lib/business/server";
import { unitUuid } from "@/lib/business/units";

const path="/gestiune/loturi-led";
const numeric=["width","height","pixelsX","pixelsY","caseCapacity","kg","watts","maxWatts"];
const technical=["pitch","receiving","module","driver","refresh","brightness","processor","spares"];
export async function saveTechnicalLot(form:FormData) {
  const db=await requireBusinessAdmin(true);
  const read=(key:string)=>String(form.get(key)??"").trim();
  const fail=(state="invalid"):never=>redirect(path+"?stare="+state);
  const operation=read("operation"),id=read("id"),partner=read("partner"),project=read("project");
  if (!["save","pair","reserve"].includes(operation) || (operation!=="reserve" && !unitUuid.test(id)) ||
      (operation==="pair" && !unitUuid.test(partner)) || (operation==="reserve" && !unitUuid.test(project))) fail();
  let payload:Record<string,unknown>={id:id||null,partner:partner||null,project:project||null,notes:read("notes")};
  if (operation==="save") {
    const specs:Record<string,boolean|number|string>={rotate:form.has("rotate")};
    for(const key of numeric) {
      const raw=read(key).replace(",",".");
      if (!raw) continue;
      const number=Number(raw);
      if (!Number.isFinite(number)||number<=0||number>1_000_000||(!["kg","watts","maxWatts"].includes(key)&&!Number.isInteger(number))) fail();
      specs[key]=number;
    }
    for(const key of technical) if(read(key)) specs[key]=read(key).slice(0,250);
    payload={...payload,label:read("label"),color:read("color"),maker:read("maker"),factory:read("factory"),specs};
  } else if (operation==="pair") {
    payload.status=read("status");
  } else {
    const units=form.getAll("units").map(String);
    if (!units.length || units.length>500 || units.some(value=>!unitUuid.test(value)) ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(read("starts"))) fail();
    payload={...payload,units,starts:read("starts"),minutes:Number(read("minutes")),columns:Number(read("columns")),rows:Number(read("rows")),
      rotated:read("rotate")==="1",exception:read("exception")};
  }
  const {error}=await db.rpc("business_technical_lots",{p_operation:operation,p_data:payload});
  if (error) fail(error.code==="23514"?"conflict":"invalid");
  redirect(path+"?stare=salvat");
}