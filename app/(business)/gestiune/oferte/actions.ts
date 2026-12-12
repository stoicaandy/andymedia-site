"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireBusinessAdmin } from "@/lib/business/server";
import { renderQuotePdf } from "@/lib/business/pdf/render";
import { calculateQuote, quoteStatuses, type QuoteInput } from "@/lib/business/quotes";

const root = "/gestiune/oferte";
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const date = /^\d{4}-\d{2}-\d{2}$/;

function dbMessage(error: { code?: string; message?: string } | null) {
  if (error?.code === "40001") return "Ciorna s-a schimbat sau este rezervată pentru emitere. Reîncarcă pagina înainte de a continua.";
  if (error?.message?.includes("Stock exception")) return "Confirmă excepția de stoc pentru pozițiile care depășesc cantitatea totală.";
  if (error?.message?.includes("Fractional physical")) return "Cantitatea fizică rezultată pentru echipamentele pe bucată trebuie să fie întreagă.";
  if (error?.message?.includes("Complete issuer")) return "Completează profilul emitentului, inclusiv TVA, și adaugă cel puțin o poziție.";
  if (["22023", "22P02", "23503", "22008", "23514"].includes(error?.code ?? "")) return "Verifică datele, tarifele, unitățile și reducerile din ofertă.";
  return "Operațiunea nu a putut fi finalizată.";
}

function validDraft(input: QuoteInput) {
  if (!input || !Array.isArray(input.lines) || input.lines.length > 200 ||
      typeof input.event !== "string" || input.event.length > 200 || typeof input.location !== "string" || input.location.length > 300 ||
      typeof input.remarks !== "string" || input.remarks.length > 4000 || typeof input.conditions !== "string" || input.conditions.length > 4000 ||
      (input.clientId != null && !uuid.test(input.clientId)) ||
      [input.start, input.end, input.validUntil].some((value) => typeof value !== "string" || (value && !date.test(value))) ||
      !["detailed", "global"].includes(input.mode)) return false;
  if (input.rentalTerms !== undefined && (typeof input.rentalTerms !== "string" || input.rentalTerms.length > 4000)) return false;
  if (input.phone !== undefined && (typeof input.phone!=="string" || input.phone.length>40)) return false;
  if (input.privateNotes !== undefined && (typeof input.privateNotes!=="string" || input.privateNotes.length>4000)) return false;
  if (input.sourceProject!==undefined&&!uuid.test(input.sourceProject)) return false;
  return input.lines.every((line) => line && typeof line.title === "string" && line.title.length <= 250 &&
    typeof line.notes === "string" && line.notes.length <= 1500 && typeof line.unit === "string" && line.unit.length <= 30 &&
    typeof line.key === "string" && line.key.length <= 80 && typeof line.override === "boolean" &&
    ["inventory", "service", "transport", "staff", "custom"].includes(line.kind) &&
    [line.itemId, line.rateId].every((id) => id == null || typeof id === "string" && uuid.test(id)) &&
    [line.quantity, line.duration, line.conversion].every((value) => Number.isSafeInteger(value) && value >= 0 && value <= 1000000000) &&
    (line.elapsedMinutes === undefined || Number.isSafeInteger(line.elapsedMinutes) && line.elapsedMinutes >= 0 && line.elapsedMinutes <= 525600) &&
    (line.intervalMinutes === undefined || Number.isSafeInteger(line.intervalMinutes) && line.intervalMinutes > 0 &&
      line.intervalMinutes <= 525600 && line.elapsedMinutes !== undefined &&
      line.duration === Math.round(line.elapsedMinutes * 1000 / line.intervalMinutes)) &&
    (line.amount == null || Number.isSafeInteger(line.amount) && line.amount >= 0 && line.amount <= 1000000000));
}

export async function saveQuote(id: string, revision: number, input: QuoteInput) {
  const db = await requireBusinessAdmin(true);
  if (!uuid.test(id) || !Number.isSafeInteger(revision) || revision < 0 || !validDraft(input)) return { error: "Verifică datele ciornei." };
  const result = await db.rpc("business_quote_save", { p_id: id, p_revision: revision, p_data: input });
  return result.error || result.data == null ? { error: dbMessage(result.error) } : { revision: result.data };
}

export async function saveQuoteVariant(id:string,input:QuoteInput) {
  const result=await saveQuote(id,0,input);
  return result.error ? {error:result.error} : {id};
}

export async function issueQuote(id: string, revision: number) {
  const db = await requireBusinessAdmin(true);
  if (!uuid.test(id) || !Number.isSafeInteger(revision) || revision < 1) return { error: "Salvează mai întâi ciorna." };
  const attempt = await db.rpc("business_quote_prepare", { p_id: id, p_revision: revision });
  if (attempt.error || !attempt.data) return { error: dbMessage(attempt.error) };
  if (attempt.data.complete) return { number: attempt.data.snapshot.number };
  try {
    const pdf = await renderQuotePdf(attempt.data.snapshot);
    const completed = await db.rpc("business_quote_finish", { p_id: id, p_pdf_base64: pdf.toString("base64") });
    if (completed.error || !completed.data) return { error: "Numărul a fost rezervat. Reîncearcă emiterea pentru a salva PDF-ul.", reserved: true };
    revalidatePath(root);
    return { number: completed.data };
  } catch {
    return { error: "Numărul a fost rezervat. Verifică configurația antetului și reîncearcă emiterea.", reserved: true };
  }
}

export async function addQuoteClient(form: FormData) {
  const db = await requireBusinessAdmin(true);
  const read = (key: string) => String(form.get(key) ?? "").trim();
  const name = read("name");
  const kind = read("kind");
  const email = read("email");
  const phone = read("phone");
  const companyId = kind === "PJ" ? read("cui") : "";
  const address = read("address");
  if (!name || name.length > 200 || (kind !== "PF" && kind !== "PJ") || companyId.length > 32 ||
      email.length > 254 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) || phone.length > 40 || address.length > 500) {
    return { error: "Verifică datele clientului." };
  }
  const result = await db.from("business_clients").insert({
    name, kind, email, phone, tax_id: companyId, billing_address: address, registration_no: "", contact_name: "", notes: "", archived: false,
  }).select("id").single();
  return result.error || !result.data ? { error: "Clientul nu a putut fi adăugat." } : { client: { id: result.data.id, name } };
}

export async function copyQuote(form: FormData) {
  const db = await requireBusinessAdmin(true);
  const id = String(form.get("id") ?? "");
  const newId = String(form.get("newId") ?? "");
  if (!uuid.test(id) || !uuid.test(newId)) redirect(root);
  const result = await db.rpc("business_quote_copy", {
    p_id: id, p_new_id: newId, p_revision: form.get("mode") === "revision", p_old_rates: form.get("oldRates") === "on",
  });
  if (result.error) redirect(`${root}/${id}?stare=eroare`);
  redirect(`${root}/${result.data}`);
}

export async function updateQuoteStatus(form: FormData) {
  const db = await requireBusinessAdmin(true);
  const id = String(form.get("id") ?? "");
  const status = String(form.get("status") ?? "");
  if (!uuid.test(id)) redirect(root);
  const result = await db.rpc("business_quote_status", { p_id: id, p_status: status });
  revalidatePath(root);
  redirect(`${root}/${id}?stare=${result.error ? "eroare" : "salvat"}`);
}

export async function saveQuotePreset(name: string, input: QuoteInput) {
  const db = await requireBusinessAdmin(true);
  if (typeof name !== "string" || !name.trim() || name.length > 100 || !validDraft(input) || !input.lines.length) {
    return { error: "Completează numele și cel puțin o poziție." };
  }
  try { calculateQuote(input, 0); } catch { return { error: "Verifică mai întâi cantitățile și reducerile." }; }
  const result = await db.rpc("business_quote_preset", { p_name: name, p_lines: input.lines });
  return result.error || !result.data ? { error: "Presetul nu a putut fi salvat. Verifică dacă numele este disponibil." } : { id: result.data };
}

export async function searchQuoteHistory(query: string, status: string, page: number) {
  const db = await requireBusinessAdmin();
  const validPage = Number.isSafeInteger(page) && page >= 1 && page <= 10000 ? page : 1;
  const result = await db.rpc("business_quote_list", {
    p_search: typeof query === "string" ? query.trim().slice(0, 150) : "",
    p_status: typeof status === "string" && Object.hasOwn(quoteStatuses, status) ? status : "",
    p_offset: (validPage - 1) * 30,
  });
  return result.error ? { error: "Istoricul nu a putut fi încărcat." } : { rows: result.data ?? [], page: validPage };
}
