import { rental } from "./operations";
import type { QuoteChoice } from "./quotes";
import type { requireBusinessAdmin } from "./server";
import {readFile} from "node:fs/promises";

type Db = Awaited<ReturnType<typeof requireBusinessAdmin>>;

async function localHistoricPrices() {
  const file=process.env.ANDYMEDIA_LOCAL_HISTORICAL_RATES_FILE;
  const prices=new Map<number,{amount:number;sourceUnit:"piece"|"square-metre"}>();
  if (!file || process.env.NODE_ENV!=="development" || process.env.ANDYMEDIA_LOCAL_EDITORIAL!=="1") return prices;
  let parsed:unknown;
  try { parsed=JSON.parse((await readFile(file,"utf8")).replace(/^\uFEFF/,"")); }
  catch { return prices; }
  if (!Array.isArray(parsed)) return prices;
  for (const row of parsed) {
    if (row?.needs_unit_review!==false || !Number.isSafeInteger(row?.inventory_number) ||
      typeof row.price_2026_ron!=="number" || !Number.isFinite(row.price_2026_ron) || row.price_2026_ron<0) continue;
    const sourceUnit=row.stock_unit==="buc"&&row.billing_unit_proposal==="buc"?"piece":
      row.stock_unit==="m2"&&row.billing_unit_proposal==="m2"?"square-metre":null;
    if (sourceUnit) prices.set(row.inventory_number,{amount:Math.round(row.price_2026_ron*100),sourceUnit});
  }
  return prices;
}

export async function quoteCatalog(db: Db) {
  const [inventory, services, rates,historic,archive] = await Promise.all([
    db.from("business_inventory").select("*").order("inventory_number"),
    db.from("business_services").select("*").order("name"),
    db.from("business_rates").select("*").eq("status", "active"),
    localHistoricPrices(),
    db.from("business_rates").select("*").eq("historical_2026", true),
  ]);
  if (archive.error || inventory.error || services.error || rates.error) throw new Error("Catalogul comercial nu a putut fi încărcat.");
  const prior = new Map((archive.data ?? []).filter(row=>!row.unit_review).map(row=>[row.inventory_id ?? row.service_id,row]));
  const pending = new Map((archive.data ?? []).filter(row=>row.unit_review).map(row=>[row.inventory_id ?? row.service_id,row.amount_bani]));
  const inventoryRates = new Map((rates.data ?? []).map((rate) => [rate.inventory_id, rate]));
  const serviceRates = new Map((rates.data ?? []).map((rate) => [rate.service_id, rate]));
  const stockUnits = { piece: "bucată", "square-metre": "m²", "linear-metre": "m" };
  return [
    ...(inventory.data ?? []).filter((item) => !item.archived && rental(item) && item.show_in_quotes!==false).map((item): QuoteChoice => {
      const rate = inventoryRates.get(item.id);
      const source=!rate&&item.sanity_id&&!item.sanity_id.startsWith("rapid-")?historic.get(item.inventory_number):undefined;
      const old = !rate ? prior.get(item.id) : undefined;
      const historical=old?.amount_bani ?? (source?.sourceUnit===item.stock_unit?source?.amount:undefined);
      return {
        id: item.id, kind: "inventory", label: item.title, group: item.category || "Echipamente", historical:historical!==undefined,
        stock: Number(item.stock_quantity), stockUnit: stockUnits[item.stock_unit],
        reviewAmount: rate ? undefined : pending.get(item.id),
        rateId: rate?.id ?? null, amount: rate?.amount_bani ?? historical ?? null, unit: rate?.billing_unit ?? old?.billing_unit ?? stockUnits[item.stock_unit],
        conversion: Math.round(Number(rate?.units_per_billing ?? 1) * 1000), durationMinutes: rate?.duration_minutes ?? old?.duration_minutes ?? null,
        conditions: rate?.conditions ?? "",
      };
    }),
    ...(services.data ?? []).filter((service) => !service.archived).map((service): QuoteChoice => {
      const rate = serviceRates.get(service.id);
      const old = !rate ? prior.get(service.id) : undefined;
      return {
        id: service.id, kind: "service", label: service.name, group: "Servicii auxiliare",
        reviewAmount: rate ? undefined : pending.get(service.id),
        stock: null, stockUnit: "", rateId: rate?.id ?? null, historical: !!old, amount: rate?.amount_bani ?? old?.amount_bani ?? null,
        unit: rate?.billing_unit ?? "prestație", conversion: Math.round(Number(rate?.units_per_billing ?? 1) * 1000),
        durationMinutes: rate?.duration_minutes ?? null, conditions: rate?.conditions ?? "",
      };
    }),
  ];
}
