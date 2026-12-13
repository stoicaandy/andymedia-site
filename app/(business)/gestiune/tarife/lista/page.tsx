import { requireBusinessAdmin } from "@/lib/business/server";
import { loadRateList } from "@/lib/business/rate-list";
import { businessDate, Check, field, fields, Label, panel, primary, secondary, TextField } from "../../ui";
import SharePdf from "../../oferte/SharePdf";
import RateListForm from "./RateListForm";

const endpoint = "/gestiune/tarife/pdf";
export const dynamic = "force-dynamic";
const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

export default async function RateListPage({ searchParams }: {
  searchParams: Promise<{ emis?: string; setari?: string }>;
}) {
  const db = await requireBusinessAdmin();
  const params = await searchParams;
  const [{ rows, conditions }, documents] = await Promise.all([
    loadRateList(db),
    db.rpc("business_rate_list_documents", { p_id: null, p_year: null, p_config: null, p_pdf: null }),
  ]);
  const history = Array.isArray(documents.data) ? documents.data : [];
  const issued = history.find(doc => doc.id === params.emis);
  const categories = [...new Set(rows.filter(row => row.kind === "equipment").map(row => row.group))];
  const date = today();
  return <main className="grid gap-5 p-4 sm:p-8">
    <h1 className="text-3xl font-semibold">Listă generală de tarife PDF</h1>
    {issued && <section className={panel} aria-label="Document emis">
      <h2 className="mb-3 text-lg font-medium">Lista a fost emisă și arhivată</h2>
      <SharePdf href={endpoint + "?id=" + issued.id} number={String(issued.reference_year)} label="Listă de tarife" />
      <a className="mt-3 inline-block underline" target="_blank" rel="noopener" href={endpoint + "?id=" + issued.id + "&inline=1"}>Deschide pentru imprimare</a>
    </section>}
    <RateListForm endpoint={endpoint} className={panel}>
      <Check name="historicPreview" title="Doar în previzualizare, completează tarifele lipsă cu valorile istorice 2026 cu unitate confirmată" />
      <details className="mb-4"><summary className="cursor-pointer">An, valabilitate și opțiuni de afișare</summary>
      <div className={fields+" mt-3"}>
        <TextField title="An de referință" name="year" type="number" value={date.slice(0,4)} required />
        <TextField title="Valabilă de la (opțional)" name="from" type="date" />
        <TextField title="Valabilă până la (opțional)" name="until" type="date" />
      </div>
      <div className="mt-4 flex flex-wrap gap-4">
        <Check title="Afișează stocul" name="stock" checked />
        <Check title="Afișează «Tarif la cerere» pentru pozițiile fără tarif activ" name="atRequest" checked />
      </div>
      </details>
      <details className="my-4 rounded-lg border border-white/10 p-4">
        <summary className="cursor-pointer">Selecție pe categorii și poziții</summary>
        <div className="grid gap-4 pt-3">
          {categories.map(group => <section key={group}>
            <label className="flex gap-3 text-sm"><input type="checkbox" name="category" value={group} className="accent-brand" />{group} · toată categoria</label>
          </section>)}
          <fieldset>
            <legend>Poziții individuale</legend>
            {rows.map(row => <label key={row.id} className="flex items-start gap-3 py-2 text-sm">
              <input type="checkbox" className="mt-1 accent-brand" name="item" value={row.id} />
              <span>{row.original && "#" + row.original + " · "}{row.title}
                {row.amount === null && <small className="block text-brand">Fără tarif activ{row.review ? " · unitate de confirmat" : ""}</small>}
              </span>
            </label>)}
          </fieldset>
        </div>
      </details>
      <details className="my-4 rounded-lg border border-white/10 p-4" open={params.setari === "1"}>
        <summary className="cursor-pointer">Condițiile comerciale ale documentului</summary>
        <div className={fields + " mt-3"}>
          <Label title="A. Închiriere echipamente"><textarea className={field} rows={8} name="equipmentConditions" defaultValue={conditions.equipment} maxLength={6000} required /></Label>
          <Label title="B. Alte servicii"><textarea className={field} rows={8} name="serviceConditions" defaultValue={conditions.services} maxLength={6000} required /></Label>
        </div>
        <button className={secondary + " mt-3"} type="submit" name="operation" value="settings">Salvează condițiile centrale</button>
      </details>
      <p className="text-sm text-zinc-300">{rows.filter(row => row.amount === null).length} poziții fără tarif activ.</p>
      <label className="my-3 flex items-center gap-3 text-sm text-zinc-300"><input className="accent-brand" name="confirmed" type="checkbox" />
        Confirm regimul TVA și condițiile documentului.</label>
      <div className="flex flex-wrap gap-2">
        <button className={primary} type="submit" name="operation" value="complete">Generează listă completă de tarife PDF</button>
        <button className={secondary} type="submit" name="operation" value="selected">Emite selecția</button>
        <button className={secondary} type="submit" name="operation" value="preview-complete" formTarget="_blank">Previzualizează lista completă</button>
        <button className={secondary} type="submit" name="operation" value="preview-selected" formTarget="_blank">Previzualizează selecția</button>
      </div>
    </RateListForm>
    <section className={panel}>
      <h2 className="text-lg font-medium">Liste emise</h2>
      {history.map(doc => <div key={doc.id} className="flex flex-wrap items-center gap-3 border-b border-white/10 py-2">
        <span>{doc.reference_year} · {businessDate.format(new Date(doc.created_at))}</span>
        <a className={secondary} target="_blank" rel="noopener" href={endpoint + "?id=" + doc.id + "&inline=1"}>Vezi și imprimă</a>
        <a className={secondary} href={endpoint + "?id=" + doc.id}>Descarcă</a>
      </div>)}
      {!history.length && <p className="mt-3 text-sm text-zinc-400">Nicio listă emisă.</p>}
    </section>
  </main>;
}
