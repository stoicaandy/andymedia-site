import type { QuoteInput, QuoteListRow, QuotePreset, QuoteRecord, QuoteSnapshot } from "./quotes";
import type { ProductionData } from "./production";
import type { UnitResult } from "./units";
import type { LogisticsResult } from "./logistics-registry";
import type { TechnicalResult } from "./led";
import type { CalendarFeedEvent, StaffResult } from "./staff";

type Table<Row, Insert = Partial<Row>, Update = Partial<Insert>> = { Row: Row; Insert: Insert; Update: Update; Relationships: [] };
type Entity = { id: string; updated_at: string };
export type Inventory = Entity & {
  inventory_number: number; sanity_id: string | null; title: string; category: string | null;
  operator_retired_at?:string|null;
  stock_quantity: number; stock_unit: "piece" | "square-metre" | "linear-metre"; archived: boolean;
  source_updated_at: string | null;
  catalog_quantity?: number | null;
  show_in_quotes?:boolean;show_in_rates?:boolean;
  asset_kind?:string; asset_owner_type?:string|null;asset_owner?:string;asset_register?:boolean;asset_qr?:boolean;
  asset_reservable?:boolean;asset_rentable?:boolean;asset_public?:boolean;asset_internal?:boolean;
};
export type AuxiliaryService = Entity & { name: string; notes: string; archived: boolean };
export const billingUnits = ["bucată", "pereche", "set", "case", "sistem", "m²", "m", "prestație", "zi", "oră", "eveniment", "km", "fix"] as const;
export type BillingUnit = typeof billingUnits[number];
export type Rate = {
  historical_2026?: boolean; unit_review?: string | null;
  id: string; inventory_id: string | null; service_id: string | null; amount_bani: number; currency: "RON";
  billing_unit: BillingUnit; units_per_billing: number; duration_minutes: number | null; conditions: string;
  status: "draft" | "active" | "retired"; valid_from: string | null; valid_to: string | null;
  replaces_id: string | null; created_at: string; created_by: string | null;
};
export type Client = Entity & {
  kind: "PF" | "PJ"; name: string; tax_id: string; registration_no: string; billing_address: string;
  contact_name: string; email: string; phone: string; notes: string; archived: boolean;
};
export type Company = {
  singleton: true; name: string; tax_id: string; registration_no: string; billing_address: string;
  bank: string; iban: string; email: string; phone: string; conditions: string; rental_terms: string;
  vat_registered: boolean | null; vat_basis_points: number | null; updated_at: string;
};
export type QuoteSummary = {
  id: string; client_id: string | null; event_name: string; event_date: string | null;
  status: string; issued_number: string | null; issued_at: string | null; created_at: string;
};
export type SyncItem = Omit<Inventory, "id" | "sanity_id" | "source_updated_at" | "updated_at"> & {
  sanity_id: string; source_updated_at: string;
};

export type EquipmentIntake = {
  purchase_date: string | null; purchase_bani: number | null;
  units: { number: string; serial: string | null }[];
  rate_bani: number | null; activate: boolean;
};

export type BusinessDatabase = {
  public: {
    Tables: {
      business_audit: Table<{action:string;entity:string;occurred_at:string}, never, never>;
      business_inventory: Table<Inventory, never, never>;
      business_services: Table<AuxiliaryService, Omit<AuxiliaryService, keyof Entity>>;
      business_rates: Table<Rate, never, never>;
      business_clients: Table<Client, Omit<Client, keyof Entity>>;
      business_company: Table<Company, Omit<Company, "updated_at">>;
      business_quotes: Table<QuoteSummary & QuoteRecord & { issued_document: QuoteSnapshot | null }, never, never>;
      business_quote_presets: Table<QuotePreset, never, never>;
    };
    Views: { business_latest_rates: { Row: Rate; Relationships: [] } };
    Functions: {
      business_settings: { Args: { p_data: Record<string, string | boolean> }; Returns: {
        days: number | null; prefix: string; next: number; year: number; revision: number;
        admins?: { id: string; email: string; self: boolean; active: boolean }[]
      } };
      business_is_admin: { Args: Record<never, never>; Returns: boolean };
      business_units: { Args: { p_operation: string; p_data: Record<string, unknown> }; Returns: UnitResult | null };
      business_logistics: { Args: { p_operation:string; p_data:Record<string,unknown> }; Returns: LogisticsResult | null };
      business_technical_lots: { Args: {p_operation:string;p_data:Record<string,unknown>};Returns:TechnicalResult|null };
      business_custody: { Args: {p_operation:string;p_data:Record<string,unknown>};Returns:{id:string;unit:string|null;vehicle:string|null;person:string;issued_at:string;returned_at:string|null}[] };
      business_staff: { Args: {p_operation:string;p_data:Record<string,unknown>};Returns:StaffResult|null };
      business_calendar_feed: { Args: {p_token:string};Returns:CalendarFeedEvent[]|null };
      business_asset_flags: { Args:{p_id:string;p_data:Record<string,unknown>};Returns:undefined };
      business_unit_media: { Args: { p_unit: string; p_id: string | null; p_filename: string | null; p_mime: string | null };
        Returns: { id: string; filename: string; mime: string }[] };
      business_accounts:{Args:{p_data:Record<string,unknown>};Returns:{email?:string;linked?:boolean}};
      business_archive:{Args:{p_data:Record<string,unknown>};Returns:{total:number;documents:{id:string;kind:string;created_at:string;title:string;number:string;project:string;beneficiary:string}[]}};
      business_logistics_pdf: { Args: { p_id: string | null; p_snapshot: Record<string, unknown> | null; p_pdf: string | null };
        Returns: { id?: string; pdf?: string; number?: number; documents?: { id: string; number: number; title: string; created_at: string }[] } | null };
      business_production: { Args: { p_operation: string; p_data: Record<string, unknown> }; Returns: ProductionData };
      business_event_save: { Args: {p_data:Record<string,unknown>};Returns:string };
      business_event_from_quote: { Args:{p_quote:string};Returns:string };
      business_reserve_event_day: { Args:{p_project:string;p_item:string;p_quantity:number};Returns:ProductionData };
      business_event_resource: { Args:{p_data:Record<string,unknown>};Returns:{id:string} };
      business_container_replace: { Args:{p_id:string;p_units:string[]};Returns:string };
      business_retire_model: { Args:{p_id:string;p_retired:boolean};Returns:string };
      business_unit_state: { Args:{p_id:string;p_state:string;p_note:string};Returns:string };
      business_approve_rates: { Args:{p_ids:string[]};Returns:number };
      business_unit_availability: { Args:{p_id:string;p_ready:boolean;p_note:string};Returns:string };
      business_unit_resources: { Args:{p_unit:string;p_id:string|null;p_filename:string|null;p_mime:string|null;p_shared:boolean};Returns:{id:string;unit_id:string;filename:string;mime:string;model_shared:boolean}[] };
      business_rate_list_settings: { Args: { p_equipment: string | null; p_services: string | null }; Returns: { equipment: string; services: string } | null };
      business_rate_list_documents: { Args: { p_id: string | null; p_year: number | null; p_config: Record<string, unknown> | null; p_pdf: string | null };
        Returns: { id?: string; base64?: string; year?: number } | { id: string; created_at: string; reference_year: number }[] | null };
      business_equipment_intake: { Args: { p_sanity_id: string; p_data: EquipmentIntake | null }; Returns: EquipmentIntake | null };
      business_equipment_apply_intake: { Args: { p_sanity_id: string }; Returns: boolean };
      business_sync_review:{Args:{p_data:Record<string,unknown>};Returns:{observed_at?:string;succeeded_at?:string;last_error?:string;failed_at?:string;
        pending?:{id:string;title:string}[];fingerprint?:string;issue?:string;changed?:number;diff?:{id:string;num:number;action:"new"|"archive"|"update"|"conflict";before:unknown[]|null;after:unknown[]|null}[]}};
      business_sync_inventory: { Args: { p_source: string; p_observed_at: string; p_items: SyncItem[]; p_allow_empty: boolean }; Returns: number };
      business_save_rate: { Args: {
        p_inventory_id: string | null; p_service_id: string | null; p_previous_id: string | null;
        p_amount_bani: number; p_unit: BillingUnit; p_conversion: number; p_minutes: number | null;
        p_conditions: string; p_activate: boolean;
      }; Returns: string };
      business_bulk_rates: { Args: { p_ids: string[]; p_basis_points: number; p_rounding_bani: number }; Returns: number };
      business_quote_save: { Args: { p_id: string; p_revision: number; p_data: QuoteInput }; Returns: number };
      business_quote_prepare: { Args: { p_id: string; p_revision: number }; Returns: { snapshot: QuoteSnapshot; complete: boolean } };
      business_quote_finish: { Args: { p_id: string; p_pdf_base64: string }; Returns: string };
      business_quote_preview: { Args: { p_id: string }; Returns: QuoteSnapshot };
      business_quote_pdf: { Args: { p_id: string }; Returns: { base64: string; name: string; sha256: string } | null };
      business_quote_list: { Args: { p_search: string; p_status: string; p_offset: number }; Returns: QuoteListRow[] };
      business_quote_status: { Args: { p_id: string; p_status: string }; Returns: undefined };
      business_quote_copy: { Args: { p_id: string; p_new_id: string; p_revision: boolean; p_old_rates: boolean }; Returns: string };
      business_quote_preset: { Args: { p_name: string; p_lines: QuoteInput["lines"] }; Returns: string };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
