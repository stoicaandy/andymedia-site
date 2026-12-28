import { rental } from "./operations";
import { getEquipmentCatalog } from "@/sanity/equipment-content";
import { businessAccess } from "./server";
import originalNotes from "./rate-history-notes.json";
import {readFile} from "node:fs/promises";
import {rentalTerm} from "./platform";

export const rateListConditions = {
  equipment: [
    "Prețurile nu includ transport, montaj sau operare, acestea fiind negociate în funcție de complexitatea montajului, și sunt fără TVA.",
    "Prețurile sunt valabile în județul Iași.",
    rentalTerm,
    "Prețurile sunt valabile doar în cadrul unui contract cu avans plătit.",
  ].join("\n"),
  services: [
    "Prețurile se referă doar la servicii, echipamentul aferent nefiind inclus în preț.",
    "Prețurile sunt valabile în județul Iași.",
    "Prețurile sunt valabile în limita a 8 h.",
    "Prețurile sunt valabile doar în cadrul unui contract cu avans plătit.",
  ].join("\n"),
};

const historic = new Map(originalNotes.map(item => [item.number, item]));
const stockUnits = { piece: "buc.", "square-metre": "m²", "linear-metre": "m" };
type Db = NonNullable<Awaited<ReturnType<typeof businessAccess>>["db"]>;
export type RateListRow = {
  id: string; kind: "equipment" | "services"; group: string; original?: string;
  title: string; notes: string; stock: string; amount: number | null; unit: string; review: boolean;
  description?:string;
};

export async function loadRateList(db: Db) {
  type OriginalRow={id:string;number:number;title:string;description:string;notes:string;review?:boolean};
  const file=process.env.NODE_ENV==="development"?process.env.ANDYMEDIA_LOCAL_RATES_CATALOG_FILE:undefined;
  const [company, equipment, services, rates, catalog, conditions, original] = await Promise.all([
    db.from("business_company").select("*").maybeSingle(),
    db.from("business_inventory").select("*").eq("archived", false).order("inventory_number"),
    db.from("business_services").select("*").eq("archived", false).order("name"),
    db.from("business_rates").select("*").eq("status", "active"),
    getEquipmentCatalog(),
    db.rpc("business_rate_list_settings", { p_equipment: null, p_services: null }),
    file?readFile(file,"utf8").then(text=>JSON.parse(text) as {equipment:OriginalRow[];services:OriginalRow[]}).catch(()=>null):null,
  ]);
  if ([company, equipment, services, rates, conditions].some(value => value.error)) throw new Error("rate list data");
  const display = new Map(catalog.rows.map(row => [row.nr, row]));
  const issued = new Map(rates.data?.filter(rate => rate.valid_from && Date.parse(rate.valid_from) <= Date.now())
    .map(rate => [rate.inventory_id ?? rate.service_id, rate]));
  const rows: RateListRow[] = [
    ...(equipment.data ?? []).filter(item=>rental(item) && item.show_in_rates!==false).map((item): RateListRow => {
      const historical = historic.get(item.inventory_number);
      const publicRow = display.get(item.inventory_number);
      const rate = issued.get(item.id);
      return {
        id: item.id, kind: "equipment", group: item.category || "Echipamente",
        original: historical?.original ?? String(item.inventory_number), title: item.title,
        description:publicRow?.description,
        notes: [historical?.note || publicRow?.notes, rate?.conditions].filter(Boolean).join(" · "),
        stock: `${new Intl.NumberFormat("ro-RO",{maximumFractionDigits:3}).format(Number(item.stock_quantity))} ${stockUnits[item.stock_unit]}`, amount: rate?.amount_bani ?? null,
        unit: rate?.billing_unit ?? "", review: Boolean(historical?.review && !rate),
      };
    }),
    ...(services.data ?? []).map((item): RateListRow => {
      const rate = issued.get(item.id);
      return { id: item.id, kind: "services", group: "", title: item.name, stock: "",
        notes: [item.notes, rate?.conditions].filter(Boolean).join(" · "), amount: rate?.amount_bani ?? null,
        unit: rate?.billing_unit ?? "", review: false };
    }),
  ];
  const byId=new Map(rows.map(row=>[row.id,row]));
  const commercial=original?[...original.equipment,...original.services].flatMap(source=>{
    const row=byId.get(source.id);
    if(!row)return [];
    return [{...row,title:source.title,original:String(source.number),description:source.description,
      notes:[source.notes,source.review&&!row.amount?"Unitate de confirmat":""].filter(Boolean).join(" · "),
      review:Boolean(source.review&&!row.amount)}];
  }):rows;
  return { company: company.data, rows:commercial, conditions: conditions.data ?? rateListConditions };
}
