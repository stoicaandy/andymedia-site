import {cp,mkdtemp,readFile,writeFile,rename} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {PGlite} from "@electric-sql/pglite";
import {getDocument} from "pdfjs-dist/legacy/build/pdf.mjs";

const source=process.argv[2];
if(!source||!process.argv.includes("--persistent-local")) throw Error("Indică directorul sursă și --persistent-local.");
const target=resolve(".andymedia-local/test");
const json=async name=>JSON.parse((await readFile(join(source,"date-private",name),"utf8")).replace(/^\uFEFF/,""));
const [equipment,services]=await Promise.all([json("tarife-echipamente.json"),json("tarife-servicii-auxiliare.json")]);
const original=getDocument({data:new Uint8Array(await readFile(join(source,"surse","preturi2026.pdf")))});
const lines=[];
try {
  const pdf=await original.promise;
  for(let page=1;page<=pdf.numPages;page++) {
    const text=await (await pdf.getPage(page)).getTextContent();
    const rows=new Map();
    for (const item of text.items) if(item.str?.trim()) {
      const y=Math.round(item.transform[5]);
      if(!rows.has(y)) rows.set(y,[]);
      rows.get(y).push({x:item.transform[4],text:item.str.trim()});
    }
    for(const row of [...rows.values()]) {
      row.sort((a,b)=>a.x-b.x);
      const price=row.filter(cell=>cell.x>=360&&cell.x<415).map(cell=>cell.text).join(" ").match(/^(\d+)\s*LEI/i);
      if(price) lines.push({amount:Number(price[1]),description:row.filter(cell=>cell.x>=209&&cell.x<327).map(cell=>cell.text).join(" ")});
    }
  }
} finally { await original.destroy(); }
const priced=[...equipment,...services].filter(row=>row.price_2026_ron!==null);
if(equipment.length!==49||services.length!==7||lines.length!==priced.length||
  priced.some((row,index)=>row.price_2026_ron!==lines[index].amount)) throw Error("Valorile extrase din PDF diferă de transcriere. Importul a fost oprit.");
const descriptions=new Map(priced.map((row,index)=>[row,lines[index].description]));
const pair=new Set([3,4,7,8,24,30,31]);
const sets=new Map([[13,4],[17,10]]);
const unresolved=new Set([32,33,34,35]);
const savedNames=[
  "Transport cu Auto Mercedes Sprinter 316","Montaj echipament în limita unei auto 3,5 t",
  "Montaj echipament în limita unei auto, fără acces facil","Mixaj / operare / calibrare sunet",
  "Operator grafică vizuală","Operator lumini","DJ",
];
const rentalTerm="Tarifele standard de închiriere acoperă maximum 24 de ore în total, incluzând maximum 10–12 ore de utilizare efectivă la eveniment și timpii aferenți montajului și demontării.";
const running=await fetch("http://127.0.0.1:3165/gestiune",{signal:AbortSignal.timeout(1500)}).then(()=>true,error=>{
  if(error.cause?.code==="ECONNREFUSED")return false;
  throw error;
});
if(running) throw Error("Oprește testul persistent înainte de import.");
const backup=await mkdtemp(join(tmpdir(),"andymedia-backup-tarife2026-"));
await cp(join(target,"postgres"),join(backup,"postgres"),{recursive:true,errorOnExist:true});
console.log("Backup local: "+backup);
const db=new PGlite(join(target,"postgres"));
try {
  const metadata=await db.transaction(async tx=>{
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)",["10000000-0000-4000-8000-000000000001"]);
    const register=async(inventory,service,amount,unit,conversion,minutes)=>{
      const args=[inventory,service];
      const active=(await tx.query("select * from public.business_rates where inventory_id is not distinct from $1 and service_id is not distinct from $2 and status='active'",args)).rows[0];
      if(active?.amount_bani===amount&&active.billing_unit===unit&&Number(active.units_per_billing)===conversion&&active.duration_minutes===minutes) return;
      const previous=(await tx.query("select id from public.business_rates where inventory_id is not distinct from $1 and service_id is not distinct from $2 order by created_at desc,id desc limit 1",args)).rows[0]?.id??null;
      await tx.query("select public.business_save_rate($1,$2,$3,$4,$5,$6,$7,$8,true)",[...args,previous,amount,unit,conversion,minutes,""]);
    };
    const models=[];
    for(const row of equipment) {
      const number=row.inventory_number;
      const model=(await tx.query("select id,stock_unit from public.business_inventory where inventory_number=$1 and sanity_id is not null and sanity_id not like 'rapid-%' and not archived",[number])).rows[0];
      if(!model) throw Error("Lipsește modelul original #"+number);
      const unit=number===36?"m²":pair.has(number)?"pereche":sets.has(number)?"set":"bucată";
      const review=unresolved.has(number);
      if((number===36&&model.stock_unit!=="square-metre")||(number!==36&&model.stock_unit!=="piece")) throw Error("Unitate de stoc neașteptată #"+number);
      if(!review&&row.price_2026_ron!==null) await register(model.id,null,row.price_2026_ron*100,unit,sets.get(number)??(pair.has(number)?2:1),1440);
      models.push({id:model.id,number,title:row.pdf_name,description:descriptions.get(row)??(number===10?"Mixer digital":""),notes:row.pdf_notes,review});
    }
    const auxiliary=[];
    for(const [index,row] of services.entries()) {
      const items=(await tx.query("select id,name from public.business_services where name=$1 or name=$2",[savedNames[index],row.name])).rows;
      if(items.length>1) throw Error("Mai multe servicii corespund rândului "+row.pdf_row);
      const id=items[0]?.id??(await tx.query("insert into public.business_services(name,notes) values($1,$2) returning id",[row.name,row.notes])).rows[0].id;
      await register(null,id,row.price_2026_ron*100,"prestație",1,480);
      auxiliary.push({id,number:row.pdf_row,title:items[0]?.name??row.name,description:descriptions.get(row)??"",notes:row.notes});
    }
    await tx.query("update public.business_company set rental_terms=$1 where singleton",[rentalTerm]);
    await tx.query("update business_private.rate_list_settings set equipment=regexp_replace(equipment,$1,$2,'gi')",
      ["[^\n]*24[ ]*h[^\n]*",rentalTerm]);
    return {equipment:models,services:auxiliary};
  });
  const file=join(target,"tarife-comerciale-2026.json");
  await writeFile(file+".tmp",JSON.stringify(metadata,null,2));
  await rename(file+".tmp",file);
  console.log("PDF coincident cu transcrierea. Activate: 44 echipamente și 7 servicii. Excepții: #10 (gol), #32–35 (unitate).");
} finally { await db.close(); }
