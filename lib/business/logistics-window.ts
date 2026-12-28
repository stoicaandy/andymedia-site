import type {ProductionData} from "./production";
import type {StaffResult} from "./staff";

export function logisticsWindow(projectId:string, schedule:ProductionData["schedule"], trips:StaffResult["vehiclesBooked"]=[]) {
  const activities=[...schedule.filter(row=>["montaj","demontaj","transport","logistica"].includes(row.kind)),...trips]
    .filter(row=>row.project_id===projectId);
  if (!activities.length) return null;
  const start=Math.min(...activities.map(row=>Date.parse(row.starts)));
  const end=Math.max(...activities.map(row=>Date.parse(row.ends)));
  if (!Number.isFinite(start) || !Number.isFinite(end) || end<=start) return null;
  return {start,end};
}

export function localMinute(ms:number) {
  return new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Bucharest",dateStyle:"short",timeStyle:"short"})
    .format(ms).replace(" ","T");
}
