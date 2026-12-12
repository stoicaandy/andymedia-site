import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBusinessAdmin } from "@/lib/business/server";
import { quoteCatalog } from "@/lib/business/quote-catalog";
import { initialQuote, makeQuoteLine, quoteStatuses, type QuoteRecord } from "@/lib/business/quotes";
import { ledVariants } from "@/lib/business/led";
import { rentalTerm } from "@/lib/business/platform";
import { formatMoney } from "@/lib/business/money";
import { businessDate, Check, field, Label, Notice, panel, primary, secondary } from "../../ui";
import QuoteBuilder from "../QuoteBuilder";
import SharePdf from "../SharePdf";
import { copyQuote, updateQuoteStatus } from "../actions";
import { makeEventFromQuote } from "../../productie/actions";

export const dynamic = "force-dynamic";
const root = "/gestiune/oferte";
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export default async function QuotePage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ stare?: string; led?: string; width?: string; height?: string; rotate?: string;eveniment?: string }>;
}) {
  const db = await requireBusinessAdmin();
  const requested = (await params).id;
  const fresh = requested === "noua";
  if (!fresh && !uuid.test(requested)) notFound();
  const id = fresh ? randomUUID() : requested;
  const quote = fresh ? null : await db.from("business_quotes").select(
    "id,revision,draft_options,status,issued_number,issued_document,revises_id,reserved",
  ).eq("id", id).maybeSingle();
  if (quote?.error) throw new Error("Oferta nu a putut fi încărcată.");
  if (!fresh && !quote?.data) notFound();
  const record: QuoteRecord | undefined = quote?.data ?? undefined;
  const snapshot = quote?.data?.issued_document;
  if (record && record.status !== "draft" && snapshot) {
    const currentStatus = ["issued", "sent"].includes(record.status) && snapshot.validUntil && snapshot.validUntil < new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit",
    }).format(new Date()) ? "expired" : record.status;
    return <main className="mx-auto max-w-4xl px-4 pb-14 pt-6 sm:px-7">
      <Link href={root} className="text-sm text-zinc-400 hover:text-brand">← Istoric oferte</Link>
      <h1 className="mt-4 text-3xl font-semibold">Oferta {snapshot.number}</h1>
      <p className="mt-2 text-zinc-400">{quoteStatuses[currentStatus]} · {businessDate.format(new Date(snapshot.issuedAt))}</p>
      {record.revises_id && <Link className="mt-2 inline-block text-sm text-zinc-300 underline" href={`${root}/${record.revises_id}`}>Versiunea anterioară</Link>}
      {currentStatus === "accepted" && <form action={makeEventFromQuote} className="mt-3">
        <input type="hidden" name="quote" value={id} /><button className={primary}>Deschide sau creează evenimentul</button>
      </form>}
      <div className="mt-5"><Notice state={(await searchParams).stare} /></div>
      <section className={`${panel} mt-4 grid gap-3`}>
        <p className="font-medium">{snapshot.event}</p>
        <p className="text-sm text-zinc-300">{snapshot.client.name} · {snapshot.location}</p>
        <p className="text-2xl font-semibold text-brand">{formatMoney(snapshot.totals.gross)}</p>
        <SharePdf href={`${root}/${id}/pdf`} number={snapshot.number} />
        <div className="flex flex-wrap gap-3 text-sm text-zinc-400">
          <a className="underline underline-offset-4 hover:text-brand" href={`${root}/${id}/export?format=csv`}>Export intern CSV</a>
          <a className="underline underline-offset-4 hover:text-brand" href={`${root}/${id}/export`}>Export intern JSON</a>
        </div>
      </section>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <form action={copyQuote} className={`${panel} grid gap-3`}>
          <input type="hidden" name="id" value={id} /><input type="hidden" name="newId" value={randomUUID()} />
          <h2 className="font-semibold">Duplică pentru alt eveniment</h2>
          <Check name="oldRates" title="Păstrează explicit tarifele istorice" />
          <button type="submit" className={secondary}>Duplică oferta</button>
        </form>
        <form action={copyQuote} className={`${panel} grid gap-3`}>
          <input type="hidden" name="id" value={id} /><input type="hidden" name="newId" value={randomUUID()} />
          <input type="hidden" name="mode" value="revision" />
          <h2 className="font-semibold">Revizuiește oferta</h2>
          <p className="text-sm text-zinc-400">Creează o ciornă pentru același client și eveniment.</p>
          <button type="submit" className={secondary}>Creează versiune nouă</button>
        </form>
      </div>
      {["issued", "sent", "expired"].includes(currentStatus) && <form action={updateQuoteStatus}
        className={`${panel} mt-4 grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]`}>
        <input type="hidden" name="id" value={id} />
        <Label title="Stare comercială"><select name="status" className={field} defaultValue="" required>
          <option value="" disabled>Alege o stare</option>
          {!["sent", "expired"].includes(currentStatus) && <option value="sent">Marchează trimisă</option>}
          <option value="accepted">Acceptată</option><option value="rejected">Refuzată</option>
          {currentStatus !== "expired" && <option value="expired">Expirată</option>}
        </select></Label><button type="submit" className={primary}>Actualizează starea</button>
      </form>}
    </main>;
  }
  if (record && record.status !== "draft") notFound();
  const [clients, company, choices, presets] = await Promise.all([
    db.from("business_clients").select("id,name").eq("archived", false).order("name"),
    db.from("business_company").select("conditions,rental_terms,vat_registered,vat_basis_points,tax_id,registration_no,billing_address").maybeSingle(),
    quoteCatalog(db),
    db.from("business_quote_presets").select("id,name,configuration").order("name"),
  ]);
  if (clients.error || company.error || presets.error) throw new Error("Editorul de oferte nu a putut fi încărcat.");
  const initial = { ...initialQuote, rentalTerms:company.data?.rental_terms || rentalTerm, conditions: company.data?.conditions ?? "", ...record?.draft_options };
  if (fresh) {
    const settings = await db.rpc("business_settings",{p_data:{}});
    if (settings.data?.days) {
      const today = new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Bucharest"}).format(new Date());
      const until = new Date(today+"T00:00:00Z");
      until.setUTCDate(until.getUTCDate()+settings.data.days);
      initial.validUntil = until.toISOString().slice(0,10);
    }
  }
  const led = await searchParams;
  if (fresh&&led.eveniment&&uuid.test(led.eveniment)) {
    const project=(await db.rpc("business_production",{p_operation:"list",p_data:{}})).data?.projects.find(item=>item.id===led.eveniment&&!item.quote_id&&item.status!=="cancelled");
    if(project) {
      initial.event=project.title.slice(0,200);
      initial.phone=project.phone??"";
      initial.location=project.location;
      initial.start=project.event_day??(project.starts?new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Bucharest",dateStyle:"short"}).format(new Date(project.starts)):"");
      initial.sourceProject=project.id;
    }
  }
  const width=Number(led.width),height=Number(led.height);
  if (fresh && led.led && uuid.test(led.led) && Number.isInteger(width) && Number.isInteger(height) &&
      width>0 && height>0 && width<=50000 && height<=50000) {
    const registry=await db.rpc("business_technical_lots",{p_operation:"list",p_data:{}});
    const lot=registry.data?.lots?.find(item=>item.id===led.led);
    const variant=lot && ledVariants(lot.specs,width,height,led.rotate==="1").find(item=>item.exact);
    if (variant && lot) initial.lines=[{...makeQuoteLine(randomUUID()),title:`Închiriere ecran LED · ${lot.model}`.slice(0,250),
      unit:"m²",quantity:Math.round(variant.area*1000),notes:`${width/1000} × ${height/1000} m · ${variant.count} cabinete`}];
  }
  const issuerReady = company.data?.vat_registered != null && Boolean(
    company.data.tax_id.trim() && company.data.registration_no.trim() && company.data.billing_address.trim(),
  );
  return <>
    <QuoteBuilder id={id} revision={record?.revision ?? 0} initial={initial} clients={clients.data ?? []}
      choices={choices} vatPoints={company.data?.vat_registered ? company.data.vat_basis_points ?? 0 : 0}
      issuerReady={issuerReady} presets={presets.data ?? []} reserved={record?.reserved ?? false}
      revises={record?.revises_id} />
    {record && record.revision > 0 && <form action={copyQuote} className="mx-auto mb-10 flex max-w-[1400px] flex-wrap gap-3 px-4 sm:px-7">
      <input type="hidden" name="id" value={id} /><input type="hidden" name="newId" value={randomUUID()} />
      <Check name="oldRates" title="Păstrează explicit tarifele ciornei" />
      <button className={secondary} type="submit">Duplică ciorna salvată</button>
    </form>}
  </>;
}
