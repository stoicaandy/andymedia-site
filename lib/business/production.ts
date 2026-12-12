export type ProductionData = {
  suppliers: { id: string; name: string; contact: string; specialties: string }[];
  projects: { id: string; quote_id: string | null; title: string; location: string; starts: string|null; ends: string|null; event_day?:string|null; phone?:string;
    budget_revenue:number|null; status: string; revenue: number; receivable: number; logistics: string }[];
  costs: { id: string; project_id: string; supplier_id: string | null; label: string; estimated: number; actual: number | null; reference:string|null; category:string|null; paid:number; mirror:string|null }[];
  payments: { id: string; project_id: string; label: string; amount: number }[];
  reservations: { id: string; project_id: string; inventory_id: string; supplier_id: string | null; quantity: number; starts: string; ends: string }[];
  schedule: { id: string; project_id: string; supplier_id: string | null; kind: string; label: string; starts: string; ends: string }[];
};
