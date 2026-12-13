import { parseDecimal } from "./money";
import { formatDuration } from "./duration";

export type Adjustment = { kind: "percent" | "fixed"; value: number };
export type QuoteLine = {
  key: string; kind: "inventory" | "service" | "transport" | "staff" | "custom";
  itemId: string | null; rateId: string | null; title: string; notes: string; unit: string;
  quantity: number; duration: number; conversion: number; amount: number | null;
  elapsedMinutes?: number; intervalMinutes?: number;
  discount: Adjustment | null; override: boolean;
};
export type QuoteInput = {
  clientId: string | null; event: string; location: string; start: string; end: string;
  phone?: string; privateNotes?: string;
  sourceProject?:string;
  rentalTerms?: string;
  validUntil: string; remarks: string; conditions: string; mode: "detailed" | "global";
  lines: QuoteLine[]; discount: Adjustment | null; negotiated: number | null; advance: Adjustment | null;
};
export type QuoteTotals = { subtotal: number; discount: number; net: number; vat: number; gross: number; advance: number; due: number };
export type QuoteSnapshot = {
  number: string; issuedAt: string; event: string; location: string; start: string; end: string; validUntil: string;
  remarks: string; conditions: string; mode: QuoteInput["mode"];
  rentalTerms?: string | null;
  client: { name: string; tax_id: string; registration_no: string; billing_address: string; contact_name: string; email: string; phone: string };
  company: { name: string; tax_id: string; registration_no: string; billing_address: string; bank: string; iban: string; email: string; phone: string;
    vat_registered: boolean; vat_basis_points: number | null };
  lines: (QuoteLine & { lineGross: number; lineDiscount: number; total: number; group?: string })[];
  totals: QuoteTotals;
};
export type QuoteRecord = {
  id: string; revision: number; draft_options: Partial<QuoteInput>; status: string;
  issued_number: string | null; revises_id: string | null; reserved: boolean;
};
export type QuoteListRow = {
  id: string; event_name: string; event_date: string | null; status: string; beneficiary: string | null;
  issued_number: string | null; valid_until: string | null; created_at: string; event_location: string;
};
export type QuotePreset = { id: string; name: string; configuration: Pick<QuoteInput, "lines"> };
export type QuoteChoice = {
  id: string; kind: "inventory" | "service"; label: string; group: string;
  historical?: boolean;
  reviewAmount?: number;
  stock: number | null; stockUnit: string; rateId: string | null; amount: number | null;
  unit: string; conversion: number; durationMinutes: number | null; conditions: string;
};

export const initialQuote: QuoteInput = {
  clientId: null, event: "", location: "", start: "", end: "", validUntil: "", remarks: "", conditions: "",
  mode: "detailed", lines: [], discount: null, negotiated: null, advance: null,
};

export const quoteStatuses: Record<string, string> = {
  draft: "Ciornă", issued: "Emisă", sent: "Trimisă", accepted: "Acceptată", rejected: "Refuzată", expired: "Expirată",
};
export const lineKinds: Record<QuoteLine["kind"], string> = {
  inventory: "Echipamente", service: "Servicii auxiliare", transport: "Transport", staff: "Personal tehnic", custom: "Alte poziții",
};

export function quoteDecimal(value: string, precision: number, max = 1000000000) {
  return parseDecimal(value, precision, max);
}

function rounded(numerator: bigint, divisor: bigint) {
  const result = Number((numerator + divisor / 2n) / divisor);
  if (!Number.isSafeInteger(result)) throw new Error("Valoarea este prea mare.");
  return result;
}

function portion(base: number, adjustment: Adjustment | null) {
  if (!adjustment) return 0;
  if (!Number.isSafeInteger(adjustment.value) || adjustment.value < 0 ||
      (adjustment.kind === "percent" && adjustment.value > 10000)) throw new Error("Procent sau sumă nevalidă.");
  const value = adjustment.kind === "percent" ? rounded(BigInt(base) * BigInt(adjustment.value), 10000n) : adjustment.value;
  if (value < 0 || value > base) throw new Error("Reducerea sau avansul depășește baza de calcul.");
  return value;
}

export function calculateQuote(input: QuoteInput, vatPoints: number) {
  const lines = input.lines.map((line) => {
    if (line.quantity <= 0 || line.duration <= 0) throw new Error("Cantitatea și durata trebuie să fie pozitive.");
    const lineGross = rounded(BigInt(line.amount ?? 0) * BigInt(line.quantity) * BigInt(line.duration), 1000000n);
    const lineDiscount = portion(lineGross, line.discount);
    return { ...line, lineGross, lineDiscount, total: lineGross - lineDiscount };
  });
  const subtotal = lines.reduce((sum, line) => sum + line.total, 0);
  if (!Number.isSafeInteger(subtotal)) throw new Error("Subtotalul este prea mare.");
  if (input.negotiated != null && (input.discount || input.negotiated < 0 || input.negotiated > subtotal)) {
    throw new Error("Totalul negociat înlocuiește reducerea globală și trebuie să fie cel mult egal cu subtotalul.");
  }
  const discount = input.negotiated != null ? subtotal - input.negotiated : portion(subtotal, input.discount);
  const net = subtotal - discount;
  const vat = rounded(BigInt(net) * BigInt(vatPoints), 10000n);
  const gross = net + vat;
  if (!Number.isSafeInteger(gross)) throw new Error("Totalul este prea mare.");
  const advance = portion(gross, input.advance);
  return { lines, totals: { subtotal, discount, net, vat, gross, advance, due: gross - advance } };
}

export function makeQuoteLine(key: string, choice?: QuoteChoice, custom: "transport" | "staff" | "custom" = "custom"): QuoteLine {
  return {
    key, kind: choice?.kind ?? custom, itemId: choice?.id ?? null, rateId: choice?.rateId ?? null,
    title: choice?.label ?? "",
    notes: [choice?.durationMinutes ? `Interval tarifar: ${formatDuration(choice.durationMinutes)}.` : "", choice?.conditions].filter(Boolean).join(" ").slice(0, 1500),
    ...(choice?.durationMinutes ? { elapsedMinutes: choice.durationMinutes, intervalMinutes: choice.durationMinutes } : {}),
    unit: choice?.unit ?? "prestație", quantity: 1000, duration: 1000,
    conversion: choice?.conversion ?? 1000, amount: choice?.amount ?? null, discount: null, override: false,
  };
}
