"use client";

import { useState } from "react";
import { adjustedBani, formatMoney, parseDecimal, roundingOptions } from "@/lib/business/money";
import { saveBulkRateProposals } from "./actions";
import { field, fields, Label, panel, primary, secondary } from "./ui";

type Choice = { id: string; label: string; amount: number; unit: string; group: string };

export default function BulkRates({ choices }: { choices: Choice[] }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [group, setGroup] = useState("");
  const [percent, setPercent] = useState("");
  const [rounding, setRounding] = useState(500);
  const [approved, setApproved] = useState(false);
  const points = parseDecimal(percent, 2, 100000, true);
  const shown = choices.filter((item) => !group || item.group === group);
  const selectedIds = new Set(selected);
  const preview = points != null && points >= -10000 ? choices.filter((item) => selectedIds.has(item.id)).map((item) => ({
    ...item, next: adjustedBani(item.amount, points, rounding),
  })) : [];
  const valid = preview.length > 0 && preview.length <= 500 && preview.every(({ next }) => next <= 1000000000);
  const groups = [...new Set(choices.map(({ group }) => group))].sort((a, b) => a.localeCompare(b, "ro"));

  function select(ids: string[]) {
    setSelected(ids);
    setApproved(false);
  }

  return <section className={panel}>
    <h2 className="text-xl font-semibold">Ajustare procentuală</h2>
    {!choices.length ? <p className="mt-3 text-sm text-zinc-400">Adaugă un tarif activ pentru a calcula propuneri.</p> :
      <form className="mt-4 grid gap-4" action={saveBulkRateProposals}>
        <div className={fields}>
          <Label title="Procent (+/−)"><input className={field} name="percent" value={percent}
            onChange={(event) => { setPercent(event.target.value); setApproved(false); }} inputMode="decimal" maxLength={9} required placeholder="13" /></Label>
          <Label title="Rotunjire"><select className={field} name="rounding" value={rounding}
            onChange={(event) => { setRounding(Number(event.target.value)); setApproved(false); }}>
            {roundingOptions.map((option) => <option key={option} value={option}>{formatMoney(option)}</option>)}
          </select></Label>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-44 flex-1"><Label title="Categorie"><select className={field} value={group} onChange={(event) => setGroup(event.target.value)}>
            <option value="">Toate categoriile</option>{groups.map((item) => <option key={item}>{item}</option>)}
          </select></Label></div>
          <button type="button" className={secondary} onClick={() => select([...new Set([...selected, ...shown.map(({ id }) => id)])])}>Selectează afișate</button>
          {!!selected.length && <button type="button" className={secondary} onClick={() => select([])}>Golește selecția</button>}
        </div>
        <div className="max-h-64 overflow-y-auto rounded-lg border border-zinc-700 px-3">
          {shown.map(({ id, label, amount, unit }) => <label key={id} className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 border-b border-zinc-800 py-2 text-sm last:border-0">
            <input type="checkbox" checked={selectedIds.has(id)} className="size-4 accent-brand"
              onChange={(event) => select(event.target.checked ? [...selected, id] : selected.filter((item) => item !== id))} />
            <span className="min-w-0 flex-1 break-words">{label}</span><span className="text-zinc-400">{formatMoney(amount)} / {unit}</span>
          </label>)}
        </div>
        {selected.map((id) => <input key={id} type="hidden" name="rate_id" value={id} />)}
        {points == null && percent && <p className="text-sm text-brand">Introdu un procent cu cel mult două zecimale.</p>}
        {points != null && points < -10000 && <p className="text-sm text-brand">Procentul minim este −100%.</p>}
        {!!preview.length && <div>
          <h3 className="font-medium">Simulare · {preview.length} poziții</h3>
          <ul className="mt-2 max-h-64 divide-y divide-zinc-800 overflow-y-auto">
            {preview.map(({ id, label, amount, next }) => <li key={id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
              <span>{label}</span><span className="text-brand">{formatMoney(amount)} → {formatMoney(next)}</span>
            </li>)}
          </ul>
          {!valid && <p className="text-sm text-brand">Selecția poate include cel mult 500 de poziții, cu valori în limitele catalogului.</p>}
        </div>}
        <label className="flex min-h-11 items-center gap-3 text-sm text-zinc-300">
          <input type="checkbox" className="size-4 accent-brand" name="approved_preview" checked={approved}
            disabled={!valid} onChange={(event) => setApproved(event.target.checked)} /> Am verificat propunerile.
        </label>
        <button className={primary} disabled={!valid || !approved} type="submit">Salvează ca propuneri</button>
      </form>}
  </section>;
}
