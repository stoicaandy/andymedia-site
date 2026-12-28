import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { renderQuotePdf, renderRatePdf } from "../lib/business/pdf/render";
import { calculateQuote, initialQuote, makeQuoteLine, type QuoteInput, type QuoteSnapshot } from "../lib/business/quotes";

const db = new PGlite();
const admin = randomUUID();
const outsider = randomUUID();
const client = randomUUID();
const draft = randomUUID();
const inventory = randomUUID();
const lines = [39500, 45000, 45000, 68000, 113000].map((amount, index) => ({
  ...makeQuoteLine(randomUUID()), title: `Poziție fictivă ${index + 1} · Șură, Țară și lumină`,
  notes: index === 0 ? "DETALIU-INTERN-QA" : "", amount, quantity: [4000, 2000, 1000, 1000, 1000][index],
}));
const input: QuoteInput = {
  ...initialQuote, clientId: client, event: "Conferință fictivă", location: "Spațiu de test",
  start: "2099-01-02", end: "2099-01-03", validUntil: "2099-01-01",
  conditions: "Condiții fictive pentru verificarea paginării.", lines, discount: { kind: "percent", value: 1000 },
};

async function viewer(role: "anon" | "authenticated" | null, id?: string) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id ?? ""]);
  if (role) await db.exec(`set role ${role}`);
}

async function save(id: string, version: number, draftInput: QuoteInput) {
  return (await db.query<{ value: number }>("select public.business_quote_save($1,$2,$3::jsonb) as value",
    [id, version, JSON.stringify(draftInput)])).rows[0].value;
}

async function reserve(id: string, version: number) {
  return (await db.query<{ value: { snapshot: QuoteSnapshot; complete: boolean } }>(
    "select public.business_quote_prepare($1,$2) as value", [id, version])).rows[0].value;
}

async function readPdf(file: Buffer) {
  const task = getDocument({ data: new Uint8Array(file), useSystemFonts: false });
  const doc = await task.promise;
  const pages: string[] = [];
  try {
    for (let index = 1; index <= doc.numPages; index++) {
      const page = await doc.getPage(index);
      const text = await page.getTextContent();
      pages.push(text.items.flatMap((item) => "str" in item ? [item.str] : []).join(" "));
    }
    return pages;
  } finally { await task.destroy(); }
}

try {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth to anon,authenticated;
  `);
  const migration = new URL("../supabase/migrations/", import.meta.url);
  for (const file of (await readdir(migration)).filter((name) => name.endsWith(".sql")).sort()) {
    await db.exec(await readFile(new URL(file, migration), "utf8"));
  }
  await db.query("insert into auth.users values ($1),($2)", [admin, outsider]);
  await db.query("insert into public.business_admins(user_id) values ($1)", [admin]);
  await db.query("insert into public.business_clients(id,kind,name,billing_address) values ($1,'PJ','Beneficiar fictiv','Adresă sintetică')", [client]);
  await db.exec("insert into public.business_company(singleton,name,tax_id,registration_no,billing_address) values (true,'Emitent fictiv','CUI-FICTIV','REG-FICTIV','Adresă sintetică emitent')");
  await db.query("insert into public.business_inventory(id,inventory_number,title,stock_quantity,stock_unit) values ($1,9010,'Inventar fictiv',3,'piece')", [inventory]);
  await viewer("anon");
  await assert.rejects(() => db.query("select public.business_quote_pdf($1)", [draft]), { code: "42501" });
  await viewer("authenticated", outsider);
  await assert.rejects(() => save(draft, 0, input), { code: "42501" });
  await assert.rejects(() => db.query("select public.business_quote_pdf($1)", [draft]), { code: "42501" });
  await assert.rejects(() => db.query("select public.business_quote_list('','',0)"), { code: "42501" });
  await viewer("authenticated", admin);
  const version = await save(draft, 0, input);
  assert.equal(version, 1);
  assert.equal(await save(draft, 0, input), version);
  await assert.rejects(() => save(draft, 0, { ...input, event: "Conflict" }), { code: "40001" });
  await assert.rejects(() => reserve(draft, version), { code: "22023" });
  await db.exec("update public.business_company set vat_registered=false where singleton");
  const before = (await db.query<{ value: QuoteSnapshot }>("select public.business_quote_preview($1) as value", [draft])).rows[0].value;
  assert.equal(before.number, "PREVIEW");
  assert.equal(before.totals.subtotal, 474000);
  assert.equal(before.totals.discount, 47400);
  assert.equal(before.totals.net, 426600);
  assert.deepEqual(before.totals, calculateQuote(input, 0).totals);
  const activeRate = (await db.query<{ id: string }>(
    "select public.business_save_rate($1,null,null,12000,'bucată',1,60,'',true) as id", [inventory])).rows[0].id;
  const stockId = randomUUID();
  const stockInput: QuoteInput = { ...input, discount: null, lines: [{ ...lines[0], kind: "inventory",
    itemId: inventory, rateId: activeRate, quantity: 4000, amount: 12500 }] };
  await save(stockId, 0, stockInput);
  await assert.rejects(() => db.query("select public.business_quote_preview($1)", [stockId]), /Stock exception/u);
  stockInput.lines[0].override = true;
  await save(stockId, 1, stockInput);
  assert.equal((await db.query<{ value: QuoteSnapshot }>("select public.business_quote_preview($1) as value", [stockId])).rows[0].value.totals.gross, 50000);
  const timedId = randomUUID();
  const timed = { ...stockInput, lines: [{ ...stockInput.lines[0], quantity: 1000, override: false,
    elapsedMinutes: 75, intervalMinutes: 60, duration: 1250, amount: 12000 }] };
  await db.query("select public.business_quote_save($1,0,$2)", [timedId, JSON.stringify(timed)]);
  assert.equal((await db.query<{ value: QuoteSnapshot }>("select public.business_quote_preview($1) as value", [timedId])).rows[0].value.totals.gross, 15000);
  await db.query("select public.business_quote_save($1,1,$2)", [timedId, JSON.stringify({
    ...timed, lines: [{ ...timed.lines[0], duration: 1000 }],
  })]);
  await assert.rejects(() => db.query("select public.business_quote_preview($1)", [timedId]), /Invalid billing duration/u);
  const copiedStock = randomUUID();
  await db.query("select public.business_quote_copy($1,$2,false,false)", [stockId, copiedStock]);
  const copiedDraft = (await db.query<{ draft_options: QuoteInput }>("select draft_options from public.business_quotes where id=$1", [copiedStock])).rows[0].draft_options;
  assert.equal(copiedDraft.lines[0].amount, 12000);
  assert.equal(copiedDraft.lines[0].override, false);
  await db.query("select public.business_quote_preset('Preset fictiv',$1::jsonb)", [JSON.stringify(stockInput.lines)]);
  const preset = (await db.query<{ configuration: Pick<QuoteInput, "lines"> }>("select configuration from public.business_quote_presets")).rows[0].configuration;
  assert.equal(preset.lines[0].amount, null);
  const second = randomUUID();
  await save(second, 0, { ...input, discount: null, negotiated: 410000, advance: { kind: "percent", value: 2500 },
    lines: lines.map((line, index) => index ? line : { ...line, discount: { kind: "fixed", value: 5000 } }) });
  await db.exec("update public.business_company set vat_registered=true, vat_basis_points=1900 where singleton");
  const secondPreview = (await db.query<{ value: QuoteSnapshot }>("select public.business_quote_preview($1) as value", [second])).rows[0].value;
  assert.equal(secondPreview.totals.net, 410000);
  assert.equal(secondPreview.totals.vat, 77900);
  assert.equal(secondPreview.totals.advance, 121975);
  assert.equal(secondPreview.totals.due, 365925);
  await db.exec("update public.business_company set vat_registered=false,vat_basis_points=null where singleton");

  const reservation = await reserve(draft, version);
  await db.query("select public.business_settings($1)",[JSON.stringify({operation:"numerotare",prefix:"OF",revision:0})]);
  const [again, other] = await Promise.all([reserve(draft, version), reserve(second, 1)]);
  assert.deepEqual(again,reservation);
  assert.match(other.snapshot.number,/^OF-002\/\d{4}$/u);
  assert.notEqual(reservation.snapshot.number, other.snapshot.number);
  assert.match(reservation.snapshot.number, /^001\/\d{4}$/u);
  assert.deepEqual(await reserve(draft, version), reservation);
  await assert.rejects(() => save(draft, version, input), { code: "40001" });
  const pdf = await renderQuotePdf(reservation.snapshot);
  const singlePages = await readPdf(pdf);
  assert.equal(singlePages.length, 1);
  assert.match(singlePages.join(" "), /Șură, Țară și lumină/u);
  assert.match(singlePages.join(" "), /DETALIU-INTERN-QA/u);

  const global = await renderQuotePdf({ ...reservation.snapshot, mode: "global" });
  const globalText = (await readPdf(global)).join(" ");
  assert.match(globalText, /Preț final/u);
  assert.doesNotMatch(globalText, /DETALIU-INTERN-QA|Tarif unitar|Reducere|Subtotal|395,00/u);

  const multipage = await renderQuotePdf({ ...reservation.snapshot,
    lines: Array.from({ length: 95 }, (_, index) => ({ ...reservation.snapshot.lines[0],
      title: `Poziție extinsă ${index + 1}`, notes: index === 1 ? "W".repeat(1500) : "Cablare și verificare." })),
    conditions: "Condiție fictivă. ".repeat(120),
  });
  const multiPages = await readPdf(multipage);
  assert.ok(multiPages.length >= 5);
  assert.match(multiPages[1], /Echipament \/ serviciu/u);
  assert.match(multiPages.join(" "), /Poziție extinsă 95/u);
  assert.match(multiPages.at(-1) ?? "", new RegExp(`Pagina ${multiPages.length} / ${multiPages.length}`, "u"));
  const rateList = await renderRatePdf(reservation.snapshot.company, [
    { title: "Echipament fictiv", group: "Audio", unit: "bucată", amount: 88800, notes: "Interval fictiv" },
  ], new Date());
  assert.match((await readPdf(rateList)).join(" "), /Tarife private de închiriere/u);

  await assert.rejects(() => db.query("select public.business_quote_finish($1,$2)", [draft, Buffer.alloc(40).toString("base64")]), { code: "22023" });
  const issued = (await db.query<{ value: string }>("select public.business_quote_finish($1,$2) as value",
    [draft, pdf.toString("base64")])).rows[0].value;
  assert.equal(issued, reservation.snapshot.number);
  await db.query("select public.business_quote_finish($1,$2)", [draft, global.toString("base64")]);
  const stored = async () => (await db.query<{ value: { base64: string; sha256: string } }>(
    "select public.business_quote_pdf($1) as value", [draft])).rows[0].value;
  assert.deepEqual(Buffer.from((await stored()).base64, "base64"), pdf);
  assert.equal((await stored()).sha256, createHash("sha256").update(pdf).digest("hex"));
  assert.equal((await reserve(draft, version)).complete, true);
  const revised = randomUUID();
  const duplicated = randomUUID();
  await db.query("select public.business_quote_copy($1,$2,true,true)", [draft, revised]);
  await db.query("select public.business_quote_copy($1,$2,false,false)", [draft, duplicated]);
  assert.equal((await db.query<{ revises_id: string }>("select revises_id from public.business_quotes where id=$1", [revised])).rows[0].revises_id, draft);
  assert.equal((await db.query<{ client_id: string | null }>("select client_id from public.business_quotes where id=$1", [duplicated])).rows[0].client_id, null);
  await db.query("select public.business_quote_status($1,'sent')", [draft]);
  await db.query("select public.business_quote_status($1,'accepted')", [draft]);
  await assert.rejects(() => db.query("select public.business_quote_status($1,'expired')", [draft]), { code: "22023" });
  await db.query("update public.business_clients set name='Beneficiar redenumit' where id=$1", [client]);
  const archivedQuotes=await db.query<{docs:{documents:{id:string}[]}}>("select public.business_archive($1) as docs",
    [JSON.stringify({kind:"quote",beneficiary:"Beneficiar fictiv"})]);
  assert.ok(archivedQuotes.rows[0].docs.documents.some(doc=>doc.id===draft));
  const history = (await db.query<{ id: string; beneficiary: string }>(
    "select * from public.business_quote_list('Beneficiar fictiv','accepted',0)")).rows;
  assert.deepEqual(history.map(({ id, beneficiary }) => ({ id, beneficiary })), [{ id: draft, beneficiary: "Beneficiar fictiv" }]);
  assert.deepEqual(Buffer.from((await stored()).base64, "base64"), pdf);
  const flexible=randomUUID();
  const project=(await db.query<{id:string}>("select public.business_event_save($1) as id",
    [JSON.stringify({title:"Solicitare inițială",notes:"Rămâne în fișă"})])).rows[0].id;
  const flexibleInput:QuoteInput={...initialQuote,event:"Eveniment provizoriu",phone:"0000000000",privateNotes:"COST-EXTERN-CONFIDENTIAL",sourceProject:project,
    lines:[{...makeQuoteLine(randomUUID()),title:"Scenă externă",amount:12300}]};
  const flexibleVersion=(await db.query<{revision:number}>("select public.business_quote_save($1,0,$2) as revision",[flexible,JSON.stringify(flexibleInput)])).rows[0].revision;
  const alternate=randomUUID();
  await db.query("select public.business_quote_save($1,0,$2)",[alternate,JSON.stringify({...flexibleInput,event:"Varianta alternativă"})]);
  const flexibleDocument=(await reserve(flexible,flexibleVersion)).snapshot;
  assert.equal(flexibleDocument.start,"");
  assert.equal(flexibleDocument.validUntil,"");
  assert.equal(flexibleDocument.client.phone,"0000000000");
  assert.ok(!JSON.stringify(flexibleDocument).includes("COST-EXTERN-CONFIDENTIAL"));
  const flexiblePdf=(await readPdf(await renderQuotePdf(flexibleDocument))).join(" ");
  assert.match(flexiblePdf,/Scenă externă/u);
  assert.doesNotMatch(flexiblePdf,/COST-EXTERN-CONFIDENTIAL|Valabilă până/u);
  await db.query("select public.business_quote_finish($1,$2)",[flexible,(await renderQuotePdf(flexibleDocument)).toString("base64")]);
  await db.query("select public.business_quote_status($1,'accepted')",[flexible]);
  assert.equal((await db.query<{id:string}>("select public.business_event_from_quote($1) as id",[flexible])).rows[0].id,project);
  assert.equal((await db.query<{status:string}>("select status from public.business_quotes where id=$1",[alternate])).rows[0].status,"draft");
  const otherClientDraft=randomUUID();
  await db.query("select public.business_quote_copy($1,$2,false,true)",[flexible,otherClientDraft]);
  const stranger=(await db.query<{draft_options:QuoteInput}>("select draft_options from public.business_quotes where id=$1",[otherClientDraft])).rows[0].draft_options;
  assert.equal(stranger.phone,undefined);
  assert.equal(stranger.privateNotes,undefined);
  assert.equal(stranger.sourceProject,undefined);
  await viewer(null, admin);
  await assert.rejects(() => db.query("update business_private.quote_documents set checksum='changed' where quote_id=$1", [draft]), { code: "23514" });
  const restored = new PGlite({ loadDataDir: await db.dumpDataDir("gzip") });
  try {
    await restored.query("select set_config('request.jwt.claim.sub',$1,false)", [admin]);
    await restored.exec("set role authenticated");
    const restoredFile = (await restored.query<{ value: { base64: string; sha256: string } }>(
      "select public.business_quote_pdf($1) as value", [draft])).rows[0].value;
    assert.deepEqual(Buffer.from(restoredFile.base64, "base64"), pdf);
    assert.equal(restoredFile.sha256, createHash("sha256").update(pdf).digest("hex"));
  } finally { await restored.close(); }
  const dir = process.env.ANDYMEDIA_TEST_PDF_DIR;
  if (dir) {
    await mkdir(dir, { recursive: true });
    for (const [file, bytes] of [["oferta-detaliata.pdf", pdf], ["oferta-globala.pdf", global], ["oferta-multipagina.pdf", multipage], ["tarife-fictive.pdf", rateList]] as const) {
      await writeFile(resolve(dir, file), bytes);
    }
  }
  console.log(`OK · 4740 → 4266 RON, TVA/avans, retry, PDF original, RLS, istoric, PDF global și ${multiPages.length} pagini cu diacritice.`);
} finally {
  await db.close();
}
