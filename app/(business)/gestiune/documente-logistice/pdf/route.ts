import { businessAccess } from "@/lib/business/server";
import { renderLogisticsPdf } from "@/lib/business/pdf/render";
import { unitUuid } from "@/lib/business/units";
import { logisticsTitles } from "@/lib/business/logistics";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const headers = { "Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff" };
const endpoint = "/gestiune/documente-logistice";
const when = new Intl.DateTimeFormat("ro-RO",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Bucharest"});
const reply = (pdf:Uint8Array<ArrayBuffer>,inline:boolean) => new Response(pdf,{headers:{...headers,"Content-Type":"application/pdf",
  "Content-Disposition":(inline?"inline":"attachment")+'; filename="ANDYmedia-logistica.pdf"'}});
const error = (text:string,status:number) => new Response(text,{status,headers});

export async function GET(request:Request) {
  const auth = await businessAccess();
  if (!auth.db) return error("",auth.status);
  const params = new URL(request.url).searchParams;
  const id = params.get("id") ?? "";
  if (!unitUuid.test(id)) return error("",404);
  const result = await auth.db.rpc("business_logistics_pdf",{p_id:id,p_snapshot:null,p_pdf:null});
  return result.data?.pdf ? reply(new Uint8Array(Buffer.from(result.data.pdf,"base64")),params.has("inline")) : error("",404);
}

export async function POST(request:Request) {
  const auth = await businessAccess();
  if (!auth.db) return error("",auth.status);
  const origin=URL.parse(request.headers.get("origin")??"");
  if (!origin || origin.host!==request.headers.get("host") || request.headers.get("sec-fetch-site")==="cross-site") return error("",403);
  const form = await request.formData();
  const id=String(form.get("id")??"");
  const kind=String(form.get("kind")??"") as keyof typeof logisticsTitles;
  if (!unitUuid.test(id) || !Object.hasOwn(logisticsTitles,kind)) return error("Tip de document invalid.",422);
  const preview=form.get("operation")==="preview";
  const internal=form.get("recipient")!=="external";
  if (!internal && kind!=="handover" && kind!=="production") return error("Document intern. Alege predare-primire sau fișă de producție pentru terți.",422);
  if (!preview) {
    const original = await auth.db.rpc("business_logistics_pdf",{p_id:id,p_snapshot:null,p_pdf:null});
    if (original.data?.pdf) return new Response(null,{status:303,headers:{...headers,Location:endpoint+"?emis="+id}});
  }
  const [issuer,production,inventory,registry] = await Promise.all([
    auth.db.from("business_company").select("*").maybeSingle(),
    auth.db.rpc("business_production",{p_operation:"list",p_data:{}}),
    auth.db.from("business_inventory").select("id,title,stock_unit,stock_quantity").eq("archived",false),
    auth.db.rpc("business_units",{p_operation:"list",p_data:{}}),
  ]);
  if (!issuer.data?.name || !production.data || !inventory.data || registry.error) return error("Completează datele emitentului și verifică gestiunea.",422);
  const {projects,reservations,schedule}=production.data;
  const project=projects.find(item => item.id===form.get("project"));
  const units=registry.data?.units??[];
  const unit=units.find(item=>item.id===form.get("unit"));
  const models=new Map(inventory.data.map(item=>[item.id,item]));
  const states: Record<string,string> = {ready:"Disponibilă tehnic",fault:"Defectă",maintenance:"În mentenanță",retired:"Retrasă"};
  const doc = { title:logisticsTitles[kind], reference:(preview?"Previzualizare":"LOG-"+id.toUpperCase())+" · "+when.format(new Date()),
    lines:[] as {title:string;notes?:string;amount?:string}[], context:"", internal };
  if (kind==="unit") {
    if (!unit) return error("Alege unitatea.",422);
    doc.context=unit.unit_number+" · "+unit.title;
    doc.lines=[{title:unit.title,notes:[states[unit.technical],unit.location,unit.serial,unit.notes].filter(Boolean).join(" · ")}];
  } else if (kind==="inventory") {
    doc.lines=units.map(item=>({title:item.unit_number+" · "+item.title,notes:[states[item.technical],item.location].filter(Boolean).join(" · ")}));
  } else {
    if (!project) return error("Alege proiectul.",422);
    const period=[project.starts??project.event_day,project.ends].filter((value):value is string=>Boolean(value))
      .map(value=>when.format(new Date(value))).join(" – ");
    doc.context=[project.title,project.location,period].filter(Boolean).join("\n");
    if (internal && project.logistics) doc.context += "\n"+project.logistics;
    for (const item of reservations.filter(item=>item.project_id===project.id)) {
      const model=models.get(item.inventory_id);
      const notes=[when.format(new Date(item.starts)),when.format(new Date(item.ends))].join(" – ");
      doc.lines.push({title:model?.title??"Model arhivat",notes,amount:String(item.quantity)});
    }
    if (internal && ["loading","returning"].includes(kind)) {
      const assigned=await auth.db.rpc("business_units",{p_operation:"project",p_data:{project:project.id}});
      if (assigned.error) return error("Unitățile proiectului nu au putut fi verificate.",503);
      for (const item of assigned.data?.assignments??[]) doc.lines.push({
        title:item.number+" · "+item.title, notes:item.status==="loaded"?"Încărcată":item.status==="returned"?"Returnată":"Asociată",
      });
    }
    if (kind==="production") for (const item of schedule.filter(item=>item.project_id===project.id)) {
      doc.lines.push({title:internal?item.kind+" · "+item.label:item.kind,notes:when.format(new Date(item.starts))+" – "+when.format(new Date(item.ends))});
    }
  }
  if (!doc.lines.length) return error("Documentul nu are poziții.",422);
  const pdf=await renderLogisticsPdf({...issuer.data,vat_registered:issuer.data.vat_registered??false},doc);
  if (preview) return reply(new Uint8Array(pdf),true);
  const result=await auth.db.rpc("business_logistics_pdf",{p_id:id,p_snapshot:{...doc,issuer:issuer.data,project:project?.title??"",beneficiary:String(form.get("beneficiary")??"").trim().slice(0,200)},p_pdf:pdf.toString("base64")});
  if (result.error) return error("Documentul nu a putut fi arhivat.",503);
  return new Response(null,{status:303,headers:{...headers,Location:endpoint+"?emis="+id}});
}
