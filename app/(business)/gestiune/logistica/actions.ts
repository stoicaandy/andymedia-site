"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseDecimal } from "@/lib/business/money";
import { parseDuration } from "@/lib/business/duration";
import { requireBusinessAdmin } from "@/lib/business/server";
import { billingUnits } from "@/lib/business/database";
import { changeEditorial, listEditable, localEditorialPath, stagedEditorialClient } from "@/lib/business/editorial-store";
import { saveEditorialPhoto } from "@/lib/business/editorial-photos";
import { registryPath } from "@/lib/business/logistics-registry";
import { unitUuid } from "@/lib/business/units";

const uuidOrEmpty = (value:string) => !value || unitUuid.test(value);
const slugify = (text:string) => text.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const bail = (query = ""):never => redirect(registryPath + (query ? "?" + query + "&" : "?") + "stare=invalid");

export async function registerQuickEquipment(_state: { errors?: Record<string,string>; values?: Record<string,string> }, form: FormData) {
  const db = await requireBusinessAdmin(true);
  const values = Object.fromEntries(["title","categoryId","quantity"].map(key=>[key,String(form.get(key)??"").trim()]));
  values.internal=form.has("internal")?"1":"";
  const id = String(form.get("id")??"");
  const quantity = Number(values.quantity);
  const errors: Record<string,string> = {};
  if (!values.title || values.title.length>200) errors.title="Introdu o denumire de cel mult 200 de caractere.";
  if (!Number.isInteger(quantity) || quantity<1 || quantity>500) errors.quantity="Introdu un număr întreg între 1 și 500.";
  const category = values.categoryId?(await listEditable("equipmentCategory")).find(item=>item._id===values.categoryId && !item.archived):undefined;
  if (values.categoryId&&!category) errors.categoryId="Categoria selectată nu mai este disponibilă.";
  if (Object.keys(errors).length) return {errors,values};
  if (!unitUuid.test(id)) return {errors:{form:"Reîncarcă pagina pentru a porni o înregistrare nouă."},values};
  const result = await db.rpc("business_logistics",{p_operation:"register",p_data:{
    id,mode:"new",title:values.title,categoryId:category?._id??"",category:category?.title??"Necategorizat",assetKind:values.internal?"internal":"rental",
    quantity,series:[],packing:[],conversion:1,
  }});
  if (result.error || !result.data?.id) return {errors:{form:"Echipamentul nu a putut fi salvat. Încearcă din nou."},values};
  redirect(registryPath+"?batch="+id+"#lot-salvat");
}

export async function registerAdditionalEquipment(form:FormData) {
  const db=await requireBusinessAdmin(true);
  const id=String(form.get("id")??"");
  const model=String(form.get("model")??"");
  const box=String(form.get("box")??"");
  const quantity=Number(form.get("quantity"));
  if (!unitUuid.test(id)||!unitUuid.test(model)||!uuidOrEmpty(box)||!Number.isInteger(quantity)||quantity<1||quantity>500) {
    redirect(registryPath+"?stare=invalid");
  }
  const result=await db.rpc("business_logistics",{p_operation:"register",p_data:{
    id,mode:"added",model,quantity,series:[],conversion:1,packing:box?[{box,quantity}]:[],
  }});
  if (result.error) redirect(registryPath+"?model="+model+"&stare=invalid#stoc");
  redirect(registryPath+"?batch="+id+"#lot-salvat");
}

export async function replaceContainerContents(form:FormData) {
  const db=await requireBusinessAdmin(true);
  const box=String(form.get("id")??"");
  const selected=form.getAll("units").map(String);
  if (!unitUuid.test(box)||selected.length>500||selected.some(unit=>!unitUuid.test(unit))) bail();
  const result=await db.rpc("business_container_replace",{p_id:box,p_units:selected});
  redirect(registryPath+"?container="+box+"&stare="+(result.error?.code==="23514"?"conflict":result.error?"invalid":"salvat")+"#continut");
}

export async function registerBatch(form:FormData) {
  const db = await requireBusinessAdmin(true);
  const read = (key:string)=>String(form.get(key)??"").trim();
  const id = read("id");
  const mode = read("mode");
  const assetKind=read("assetKind")||"rental";
  const model = read("model");
  const title = read("title");
  const categoryId = read("categoryId");
  const quantity = Number(read("quantity"));
  const cost = read("cost") ? parseDecimal(read("cost"),2,1_000_000_000) : null;
  const rate = read("rate") ? parseDecimal(read("rate"),2,1_000_000_000) : null;
  const billing = read("billing");
  const conversion = parseDecimal(read("conversion") || "1",3,100000000);
  const supplier = read("supplier");
  const manufacturer = read("manufacturer");
  const description = read("description");
  if (!unitUuid.test(id) || !["new","added","existing"].includes(mode) ||
      !Number.isInteger(quantity) || quantity<1 || quantity>500 ||
      (mode==="new" ? !title || title.length>200 || (assetKind==="rental"&&!categoryId) : !unitUuid.test(model)) ||
      !["rental","internal","it","tools","spares","consumables"].includes(assetKind) ||
      (assetKind!=="rental"&&rate!==null) ||
      (read("cost") && cost===null) || (read("rate") && rate===null) || !uuidOrEmpty(supplier) ||
      !billingUnits.some(unit=>unit===billing) || !conversion || manufacturer.length>150 || description.length>6000) bail();
  const categories=await listEditable("equipmentCategory");
  const category=categories.find(item=>item._id===categoryId && !item.archived);
  if (mode==="new" && assetKind==="rental" && !category) bail();
  const series=read("series").split(/\r?\n/).map(line=>line.trim() || null);
  if (series.length>quantity || series.some(line=>line && line.length>150)) bail();
  let rawPacking: unknown;
  try { rawPacking=JSON.parse(read("packingRows") || "[]"); } catch { bail(); }
  if (!Array.isArray(rawPacking) || rawPacking.length>100) return bail();
  const packing=rawPacking.map(row=>{
    const type=typeof row?.type==="string"?row.type.trim():"";
    const label=typeof row?.label==="string"?row.label.trim():"";
    const units=Number(row?.quantity);
    if (!Number.isInteger(units) || units<1 || !type || (type==="existent" ? !unitUuid.test(label) : !label || label.length>160)) bail();
    return {quantity:units,type:type==="existent"?null:type,label:type==="existent"?null:label,box:type==="existent"?label:null};
  });
  if (packing.reduce((sum,row)=>sum+row.quantity,0)>quantity) bail();
  const media=[form.get("editorialPhoto"),...form.getAll("photos")].filter((file):file is File=>file instanceof File && file.size>0);
  if (media.length>6 || media.reduce((total,file)=>total+file.size,0)>2_500_000) bail();
  let photo;
  const gallery=[];
  try {
    if(mode==="new"&&assetKind!=="rental"&&media.length) throw Error("private");
    if (mode==="new") {
      for (const [index,file] of media.entries()) {
        const alt=read("photoAlt").slice(0,200) || title.slice(0,170)+" · ANDYmedia";
        const image=await saveEditorialPhoto(file,slugify(title).slice(0,76)||"echipament",alt,
          index===0 ? Number(read("photoX")||50)/100 : .5,index===0 ? Number(read("photoY")||50)/100 : .5);
        gallery.push({...image,_key:"rapid-photo-"+index});
      }
      photo=gallery[0];
    }
  } catch { bail(); }
  const {data,error}=await db.rpc("business_logistics",{p_operation:"register",p_data:{
    id,mode,model,title,manufacturer,description,categoryId,category:category?.title??"Patrimoniu",assetKind,
    quantity,cost,costMode:read("costMode"),rate,billing,conversion:conversion!/1000,supplier:supplier||null,
    purchased:read("purchased")||null,warranty:read("warranty")||null,showStock:form.has("showStock"),
    series,packing,photo,gallery,
  }});
  if (error || !data?.id) bail();
  redirect(registryPath+"?batch="+id);
}

export async function publishBatch(form:FormData) {
  const db=await requireBusinessAdmin(true);
  const id=String(form.get("id")??"");
  if (!unitUuid.test(id) || (!localEditorialPath() && !stagedEditorialClient())) bail();
  const target="rapid-"+id;
  const {data,error}=await db.rpc("business_logistics",{p_operation:"acquisition",p_data:{id}});
  if (error || !data?.model || data.details?.mode!=="new" || data.model.asset_public===false) return bail("batch="+id);
  const model=data.model;
  const details=data.details;
  const category=String(form.get("categoryId")??details.categoryId);
  if (!(await listEditable("equipmentCategory")).some(item=>item._id===category&&!item.archived)) {
    redirect(registryPath+"?batch="+id+"&stare=categorie#lot-salvat");
  }
  const records=await listEditable("equipment");
  const published=records.find(item=>item._id===target);
  const draft=records.find(item=>item._id==="drafts."+target);
  if(draft)redirect("/gestiune/editorial/echipamente?id="+encodeURIComponent(target));
  const units=await db.rpc("business_units",{p_operation:"list",p_data:{}});
  if (units.error) bail("batch="+id);
  const owned=(units.data?.units??[]).filter(unit=>unit.inventory_id===model.id).reduce((sum,unit)=>
    sum+(unit.additional && unit.technical!=="retired"?1:!unit.additional && unit.technical==="retired"?-1:0),Number(model.catalog_quantity));
  try {
    await changeEditorial("equipment",target,published?._rev??"",true,(current,all)=>{
      const slug=slugify(model.title).slice(0,80)+"-"+model.inventory_number;
      if (all.some(item=>item._id.replace(/^drafts\./,"")!==target &&
        (item.inventoryNumber===model.inventory_number || (item.slug as {current?:string})?.current===slug))) throw Error("conflict");
      if (current) return { stockQuantity:Math.max(0,owned),showStock:form.has("showStock") };
      return { title:model.title,inventoryNumber:model.inventory_number,slug:{_type:"slug",current:slug},
        category:{_type:"reference",_ref:category},manufacturer:details.manufacturer,description:details.description,
        stockQuantity:Math.max(0,owned),stockUnit:"piece",showStock:form.has("showStock"),archived:false,
        ...(details.gallery?.length ? {gallery:details.gallery} : details.photo ? {gallery:[{...details.photo,_key:"rapid-cover"}]} : {}),
      };
    });
  } catch { redirect(registryPath+"?batch="+id+"&stare=publicare"); }
  const latest=(await listEditable("equipment")).find(item=>item._id===target);
  const linked=latest?._updatedAt && await db.rpc("business_logistics",{p_operation:"link",p_data:{id,publishedAt:latest._updatedAt}});
  if (!linked || linked.error) redirect(registryPath+"?batch="+id+"&stare=relua");
  revalidatePath("/echipamente");
  redirect(registryPath+"?batch="+id+"&stare=publicat");
}

export async function manageLogistics(form:FormData) {
  const db=await requireBusinessAdmin(true);
  const read=(key:string)=>String(form.get(key)??"").trim();
  const operation=read("operation");
  const id=read("id");
  const unit=read("unit");
  const project=read("project");
  const billableModel=read("billableModel");
  const back=read("back");
  const query=unitUuid.test(back)? "container="+back : "";
  const starts=read("starts");
  const minutes=parseDuration(read("durationHours"),read("durationMinutes"));
  if (!["type","container","delete","group","move","reserve","loaded","returned","missing","fault"].includes(operation) ||
      ![id,unit,project,billableModel].every(uuidOrEmpty) || (operation==="reserve" &&
      (!project || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(starts) || !minutes || !Number.isSafeInteger(minutes)))) bail(query);
  const weight=read("weight") ? parseDecimal(read("weight"),2,9_999_900) : null;
  if (read("weight") && weight===null) bail(query);
  const units=form.getAll("units").map(String);
  if (units.length>500 || units.some(value=>!unitUuid.test(value))) bail(query);
  const {data,error}=await db.rpc("business_logistics",{p_operation:operation,p_data:{
    id:id||null,unit:unit||null,project:project||null,units,label:read("label"),type:read("type"),
    location:read("location"),technical:read("technical")||"ready",dimensions:read("dimensions"),weight:weight===null?null:weight/100,
    capacity:read("capacity")||null,confirm:read("confirm"),notes:read("notes"),starts,minutes,billableModel:billableModel||null,
  }});
  const destination=operation==="container" && data?.id ? "container="+data.id : query;
  redirect(registryPath+(destination?"?"+destination+"&":"?")+"stare="+(error?.code==="23514"?"conflict":error?"invalid":"salvat"));
}
