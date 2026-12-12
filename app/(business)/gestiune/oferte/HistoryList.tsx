"use client";

import Link from "next/link";
import { useState } from "react";
import { quoteStatuses, type QuoteListRow } from "@/lib/business/quotes";
import { businessDate, field, Label, panel, secondary } from "../ui";
import { searchQuoteHistory } from "./actions";

const root = "/gestiune/oferte";

export default function HistoryList({ initial }: { initial: QuoteListRow[] }) {
  const [rows, setRows] = useState(initial);
  const [term, setTerm] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [applied, setApplied] = useState({ term: "", status: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function search(query: string, filter: string, at: number) {
    setBusy(true);
    try {
      const result = await searchQuoteHistory(query, filter, at);
      if (!result.rows) { setError(result.error ?? "Istoricul nu a putut fi încărcat."); return; }
      setRows(result.rows); setPage(result.page); setApplied({ term: query, status: filter }); setError("");
    } finally { setBusy(false); }
  }

  return <>
    <form className={`${panel} mb-4 grid items-end gap-3 md:grid-cols-[minmax(0,1fr)_200px_auto]`}
      action={() => search(term, status, 1)}>
      <Label title="Caută client, eveniment, număr, dată sau locație">
        <input type="search" value={term} onChange={(event) => setTerm(event.target.value)} maxLength={150} className={field} />
      </Label>
      <Label title="Stare"><select value={status} onChange={(event) => setStatus(event.target.value)} className={field}>
        <option value="">Toate</option>{Object.entries(quoteStatuses).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
      </select></Label>
      <button type="submit" className={secondary} disabled={busy}>Caută</button>
    </form>
    <section className={panel} aria-label="Oferte găsite" aria-busy={busy}>
      {error && <p role="alert" className="mb-3 text-sm text-brand">{error}</p>}
      {!rows.length ? <p className="text-sm text-zinc-400">Nu există oferte pentru această selecție.</p> :
        <ul className="divide-y divide-zinc-800">{rows.slice(0, 30).map((quote) => <li key={quote.id}
          className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
          <div className="min-w-0">
            <p className="break-words font-medium">{quote.issued_number ? `${quote.issued_number} · ` : ""}{quote.event_name || "Ciornă fără denumire"}</p>
            <p className="mt-1 break-words text-sm text-zinc-400">
              {[quote.beneficiary, quote.event_location, businessDate.format(new Date(quote.event_date ?? quote.created_at)),
                quoteStatuses[quote.status]].filter(Boolean).join(" · ")}
            </p>
          </div>
          <Link className={secondary} href={`${root}/${quote.id}`}>{quote.status === "draft" ? "Continuă" : "Deschide"}</Link>
        </li>)}</ul>}
      {(page > 1 || rows.length > 30) && <div className="mt-4 flex flex-wrap gap-2">
        {page > 1 && <button className={secondary} disabled={busy} onClick={() => void search(applied.term, applied.status, page - 1)}>Pagina anterioară</button>}
        {rows.length > 30 && <button className={secondary} disabled={busy} onClick={() => void search(applied.term, applied.status, page + 1)}>Pagina următoare</button>}
      </div>}
    </section>
  </>;
}
