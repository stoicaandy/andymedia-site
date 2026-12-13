import { businessAccess } from "@/lib/business/server";
import { renderRateListPdf } from "@/lib/business/pdf/render";
import { loadRateList } from "@/lib/business/rate-list";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const listPath = "/gestiune/tarife/lista";
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "X-Content-Type-Options": "nosniff" };
const documentArgs = { p_id: null, p_year: null, p_config: null, p_pdf: null };
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

function documentResponse(content: Uint8Array<ArrayBuffer>, year: number, inline: boolean) {
  return new Response(content, { headers: { ...headers, "Content-Type": "application/pdf",
    "Content-Disposition": (inline ? "inline" : "attachment") + '; filename="ANDYmedia-tarife-' + year + '.pdf"' } });
}

export async function GET(request: Request) {
  const access = await businessAccess();
  if (!access.db) return new Response(null, { status: access.status, headers });
  const params = new URL(request.url).searchParams;
  const id = params.get("id");
  if (!id) return new Response(null, { status: 303, headers: { ...headers, Location: listPath } });
  if (!uuid.test(id)) return new Response(null, { status: 404, headers });
  const { data, error } = await access.db.rpc("business_rate_list_documents", { ...documentArgs, p_id: id });
  if (error) return new Response(null, { status: 503, headers });
  if (!data || Array.isArray(data) || !data.base64 || !data.year) return new Response(null, { status: 404, headers });
  return documentResponse(new Uint8Array(Buffer.from(data.base64,"base64")), data.year, params.has("inline"));
}

function validDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString().slice(0, 10) === value;
}

export async function POST(request: Request) {
  const access = await businessAccess();
  if (!access.db) return new Response(null, { status: access.status, headers });
  const origin = URL.parse(request.headers.get("origin") ?? "");
  const host = request.headers.get("host") ?? new URL(request.url).host;
  if (!origin || origin.host !== host || request.headers.get("sec-fetch-site") === "cross-site") {
    return new Response(null, { status: 403, headers });
  }
  const fail = (message: string, status = 422) => new Response(message, { status, headers });
  try {
    const form = await request.formData();
    const read = (key: string) => String(form.get(key) ?? "").trim();
    const conditions = { equipment: read("equipmentConditions"), services: read("serviceConditions") };
    if (Object.values(conditions).some(value => !value || value.length > 6000)) return fail("Completează condițiile comerciale.");
    if (read("operation") === "settings") {
      const result = await access.db.rpc("business_rate_list_settings", { p_equipment: conditions.equipment, p_services: conditions.services });
      if (result.error) return fail("Condițiile nu au putut fi salvate.", 503);
      return new Response(null, { status: 303, headers: { ...headers, Location: listPath } });
    }
    const year = Number(read("year"));
    const from = read("from"), until = read("until");
    if (!/^(20|21)\d{2}$/.test(read("year")) || (from&&!validDate(from)) || (until&&!validDate(until)) || (from&&until&&from>until)) return fail("Verifică anul de referință și datele de valabilitate pe care ai ales să le completezi.");
    const { company, rows } = await loadRateList(access.db);
    const preview=read("operation").startsWith("preview");
    if (form.has("historicPreview")) {
      if (!preview) return fail("Debifează previzualizarea istorică înainte de emitere.");
      const archive = await access.db.from("business_rates").select("*").eq("historical_2026",true);
      if (archive.error) return fail("Istoricul nu este disponibil.",503);
      const history = new Map(archive.data.filter(rate=>!rate.unit_review).map(rate=>[rate.inventory_id ?? rate.service_id,rate]));
      for (const row of rows) {
        const old = history.get(row.id);
        if (row.amount !== null || !old) continue;
        row.amount = old.amount_bani;
        row.unit = old.billing_unit;
        row.notes = ["Istoric 2026",row.notes].filter(Boolean).join(" · ");
      }
    }
    if (!company?.name || (!preview && (!company.tax_id || !company.registration_no || !company.billing_address ||
        !company.email || !company.phone || company.vat_registered == null))) {
      return fail("Pentru emitere, completează datele emitentului și regimul TVA în «Datele companiei».");
    }
    if (!preview&&!form.has("confirmed")) return fail("Bifează «Confirm regimul TVA și condițiile documentului» pentru a arhiva lista.");
    const ids = new Set(form.getAll("item").map(String));
    const categories = new Set(form.getAll("category").map(String));
    const selected = rows.filter(row => read("operation") === "complete" || read("operation") === "preview-complete" ||
      ids.has(row.id) || (row.kind === "equipment" && categories.has(row.group)));
    if (!selected.length) return fail("Selectează o categorie sau cel puțin o poziție.");
    const options = { year, from, until, issued: new Date(), showStock: form.has("stock"),
      atRequest: form.has("atRequest"), conditions, rows: selected };
    const pdf = await renderRateListPdf({ ...company, vat_registered: company.vat_registered===true }, options);
    if (preview) return documentResponse(new Uint8Array(pdf), year, true);
    const saved = await access.db.rpc("business_rate_list_documents", {
      ...documentArgs, p_year: year, p_config: { ...options, company }, p_pdf: pdf.toString("base64"),
    });
    if (saved.error || !saved.data || Array.isArray(saved.data) || !saved.data.id) return fail("PDF-ul nu a putut fi arhivat.", 503);
    return new Response(null, { status: 303, headers: { ...headers, Location: listPath + "?emis=" + saved.data.id } });
  } catch {
    return fail("Lista nu a putut fi generată.", 503);
  }
}
