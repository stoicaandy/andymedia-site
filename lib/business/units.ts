export const unitHolds = {loan:"Împrumutat",lost:"Pierdut",part:"În așteptarea unei piese"} as const;
export const labelFormats = ["40x20","50x25","60x30","70x35","80x50"] as const;
export const defaultLabel = "60x30";
export const unitUuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export const unitsPath = "/gestiune/unitati";

export type PhysicalUnit = {
  id: string; inventory_id: string; unit_number: string; serial: string | null;
  purchase_date: string | null; purchase_bani: number | null; supplier_id: string | null;
  warranty_until: string | null; technical: string; hold_reason?: "loan"|"lost"|"part"|null; location: string; notes: string; additional: boolean; acquisition_id?: string|null;
};
export type UnitEvent = { id: string; kind: string; detail: string; created_at: string; project_id: string | null };
export type UnitResult = { id?: string; units?: (PhysicalUnit & { title: string })[]; unit?: PhysicalUnit; events?: UnitEvent[];
  asOf?: string;
  assignments?: { number:string;title:string;status:string }[] };
