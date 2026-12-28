import type { ProductionData } from "./production";

export const nova = { model:36, count:36, width:500, height:1000, caseCapacity:6 } as const;
export const cabinetArea = nova.width*nova.height/1e6;

// Match Romania's civil time, rejecting nonexistent times at the DST boundary.
function localStart(local:string) {
  const utc=Date.parse(local+"Z");
  if(!Number.isFinite(utc)) return;
  const formatter=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Bucharest",dateStyle:"short",timeStyle:"short"});
  return [2,3].map(offset=>utc-offset*3600000).find(ms=>formatter.format(ms).replace(" ","T")===local);
}

export function freeCabinets(model:string,stock:number,data:ProductionData,local:string,minutes:number) {
  const start=localStart(local);
  if(start==null || minutes<=0 || !Number.isSafeInteger(minutes)) return null;
  const end=start+minutes*60000;
  const active=new Set(data.projects.filter(p=>["confirmed","planned"].includes(p.status)).map(p=>p.id));
  const changes:[number,number][]=[];
  for(const row of data.reservations) {
    if(row.inventory_id!==model || row.supplier_id || !active.has(row.project_id)) continue;
    const from=Math.max(start,Date.parse(row.starts)),to=Math.min(end,Date.parse(row.ends));
    if(from<to) changes.push([from,Number(row.quantity)],[to,-Number(row.quantity)]);
  }
  let peak=0,current=0;
  for(const [,delta] of changes.sort(([a,x],[b,y])=>a-b||x-y)) {
    current+=delta;
    peak=Math.max(peak,current);
  }
  return Math.min(nova.count,Math.max(0,Math.floor((stock-peak)/cabinetArea)));
}
