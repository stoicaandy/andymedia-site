"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatMoney } from "@/lib/business/money";
import { formatDuration, parseDuration } from "@/lib/business/duration";
import { rentalTerm } from "@/lib/business/platform";
import {
  calculateQuote, makeQuoteLine, quoteDecimal,
  type Adjustment, type QuoteChoice, type QuoteInput, type QuoteLine, type QuotePreset,
} from "@/lib/business/quotes";
import { field, fields, Label, panel, primary, secondary, TextField } from "../ui";
import { addQuoteClient, issueQuote, saveQuote, saveQuotePreset, saveQuoteVariant } from "./actions";

type Client = { id: string; name: string };
const amountLimit = 1000000000;
const root = "/gestiune/oferte";
const normalized = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const showQuantity = new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 3 });

function DecimalField({ title, value, precision, onChange, max = amountLimit }: {
  title: string; value: number | null; precision: number; onChange: (value: number | null, invalid: boolean) => void; max?: number;
}) {
  return <Label title={title}><input className={field} inputMode="decimal" maxLength={17}
    defaultValue={value == null ? "" : String(value / 10 ** precision).replace(".", ",")}
    onChange={(event) => {
      const raw = event.target.value;
      const parsed = raw.trim() ? quoteDecimal(raw, precision, max) : null;
      event.target.setCustomValidity(raw.trim() && parsed == null ? "Valoare numerică nevalidă." : "");
      onChange(parsed, Boolean(raw.trim() && parsed == null));
    }} /></Label>;
}

function AdjustmentField({ title, value, onChange }: { title: string; value: Adjustment | null; onChange: (value: Adjustment | null) => void }) {
  return <div className="grid gap-2 sm:grid-cols-2">
    <Label title={title}><select className={field} value={value?.kind ?? ""}
      onChange={(event) => onChange(event.target.value ? { kind: event.target.value as Adjustment["kind"], value: 0 } : null)}>
      <option value="">Fără</option><option value="percent">Procent (%)</option><option value="fixed">Sumă (RON)</option>
    </select></Label>
    {value && <DecimalField key={value.kind} title={value.kind === "percent" ? "Procent (%)" : "Sumă (RON)"}
      value={value.value} precision={2} max={value.kind === "percent" ? 10000 : Number.MAX_SAFE_INTEGER}
      onChange={(next) => onChange({ ...value, value: next ?? -1 })} />}
  </div>;
}

function Catalog({ choices, add }: { choices: QuoteChoice[]; add: (choice: QuoteChoice) => void }) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const groups = [...new Set(choices.map((item) => item.group))].sort((a, b) => a.localeCompare(b, "ro"));
  const visible = choices.filter((item) => (!group || item.group === group) &&
    normalized(`${item.label} ${item.group}`).includes(normalized(query.trim())));
  return <section className={panel}>
    <h2 className="text-xl font-semibold">Adaugă din catalog</h2>
    <div className={`mt-4 ${fields}`}>
      <Label title="Caută model sau serviciu"><input className={field} type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></Label>
      <Label title="Categorie"><select className={field} value={group} onChange={(event) => setGroup(event.target.value)}>
        <option value="">Toate</option>{groups.map((item) => <option key={item}>{item}</option>)}
      </select></Label>
    </div>
    {visible.length ? <div className="mt-4 max-h-80 divide-y divide-zinc-800 overflow-y-auto rounded-lg border border-zinc-800 px-3">
      {visible.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 py-2">
        <div className="min-w-0"><p className="break-words font-medium">{item.label}</p>
          <p className="mt-1 text-xs leading-relaxed text-zinc-400">
            {[item.group, item.stock != null ? `Stoc total ${showQuantity.format(item.stock)} ${item.stockUnit}` : "",
              item.amount == null ? "Tarif de completat" : `${formatMoney(item.amount)} / ${item.unit}${item.historical?" · tarif istoric 2026":""}`,
              item.reviewAmount != null ? `Istoric 2026 · ${formatMoney(item.reviewAmount)} · confirmă unitatea înainte de utilizare` : "",
              item.durationMinutes ? `${formatDuration(item.durationMinutes)} / interval` : ""].filter(Boolean).join(" · ")}
          </p>
        </div>
        <button type="button" className={secondary} aria-label={`Adaugă ${item.label}`} onClick={() => add(item)}>Adaugă</button>
      </div>)}
    </div> : <p className="mt-4 text-sm text-zinc-400">Nu există poziții pentru selecția curentă.</p>}
  </section>;
}

function QuoteLineForm({ line, index, length, warning, gross, total, onChange, move, remove }: {
  line: QuoteLine; index: number; length: number; warning?: string; gross?: number; total?: number;
  onChange: (update: Partial<QuoteLine>) => void; move: (delta: number) => void; remove: () => void;
}) {
  const elapsed = line.elapsedMinutes ?? 0;
  function setElapsed(hours: string, minutes: string) {
    const total = parseDuration(hours, minutes);
    if (total === null || !Number.isSafeInteger(total)) return;
    onChange({ elapsedMinutes: total, ...(line.intervalMinutes ? { duration: Math.round(total * 1000 / line.intervalMinutes) } : {}) });
  }
  return <article className="border-t border-zinc-800 py-3">
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(0,.8fr)_minmax(0,1fr)_minmax(0,1.15fr)]">
      <div className="col-span-2 xl:col-span-1"><Label title="Denumire"><input className={field} value={line.title} maxLength={250} onChange={(event) => onChange({ title: event.target.value })} /></Label></div>
      <DecimalField title="Cantitate" value={line.quantity} precision={3} onChange={(value) => onChange({ quantity: value ?? 0 })} />
      <Label title="Unitate"><input className={field} value={line.unit} maxLength={30} onChange={(event) => onChange({ unit: event.target.value })} /></Label>
      <DecimalField title="Tarif unitar (RON)" value={line.amount} precision={2} onChange={(amount) => onChange({ amount })} />
    </div>
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
      <p className="font-medium">Total {line.amount!=null&&total!=null?formatMoney(total):"—"}</p>
      <button type="button" className={secondary} onClick={remove}>Elimină</button>
    </div>
    {warning&&<p className="text-sm text-brand">{warning}</p>}
    <details className="mt-2" open={Boolean(warning)||undefined}>
      <summary className="cursor-pointer text-sm text-zinc-300">Discount și detalii poziție</summary>
    <div className={`mt-3 ${fields}`}>
      {!line.intervalMinutes && <DecimalField title="Număr de intervale facturate" value={line.duration} precision={3} max={1000000} onChange={(value) => onChange({ duration: value ?? 0 })} />}
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="mb-1.5 text-sm text-zinc-300">{line.intervalMinutes ? `Durată facturată · interval de ${formatDuration(line.intervalMinutes)}` : "Durata prestației"}</legend>
        <Label title="Ore"><input className={field} type="number" min={0} max={8760} value={Math.floor(elapsed / 60)} onChange={event => setElapsed(event.target.value, String(elapsed % 60))} /></Label>
        <Label title="Minute"><input className={field} type="number" min={0} max={59} value={elapsed % 60} onChange={event => setElapsed(String(Math.floor(elapsed / 60)), event.target.value)} /></Label>
      </fieldset>
      {line.kind === "inventory" && <DecimalField title="Unități fizice / unitate facturată" value={line.conversion} precision={3}
        max={100000000} onChange={(value) => onChange({ conversion: value ?? 0 })} />}
    </div>
    <div className="mt-3 grid gap-3">
      <AdjustmentField title="Discount pe poziție" value={line.discount} onChange={(discount) => onChange({ discount })} />
      <Label title="Descriere pentru oferta detaliată"><textarea className={field} rows={2} maxLength={1500} value={line.notes}
        onChange={(event) => onChange({ notes: event.target.value })} /></Label>
      {gross != null && total != null && gross !== total && <p className="text-sm text-zinc-400">Reducere {formatMoney(gross - total)} · total {formatMoney(total)}</p>}
      {line.kind === "inventory" && (warning || line.override) && <label className="flex min-h-11 items-center gap-3 text-sm text-brand">
        <input type="checkbox" className="size-4 accent-brand" checked={line.override}
          onChange={(event) => onChange({ override: event.target.checked })} /> Confirm completarea din închiriere externă.
      </label>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={index === 0} onClick={() => move(-1)} className={secondary}>Mai sus</button>
        <button type="button" disabled={index + 1 === length} onClick={() => move(1)} className={secondary}>Mai jos</button>
      </div>
    </div>
    </details>
  </article>;
}

export default function QuoteBuilder({ id, revision, initial, clients, choices, vatPoints, issuerReady, presets, reserved, revises }: {
  id: string; revision: number; initial: QuoteInput; clients: Client[]; choices: QuoteChoice[];
  vatPoints: number; issuerReady: boolean; presets: QuotePreset[]; reserved: boolean; revises?: string | null;
}) {
  const router = useRouter();
  const [input, setInput] = useState(initial);
  const [clientOptions, setClientOptions] = useState(clients);
  const [clientSearch, setClientSearch] = useState("");
  const [state, setState] = useState(revision ? "Salvată" : "Ciornă nouă");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [presetId, setPresetId] = useState("");
  const [presetName, setPresetName] = useState("");
  const latest = useRef(initial);
  const saved = useRef(initial);
  const currentRevision = useRef(revision);
  const pending = useRef<Promise<boolean> | null>(null);
  const clientForm = useRef<HTMLDetailsElement>(null);

  function change(patch: Partial<QuoteInput>) {
    const updated = { ...latest.current, ...patch };
    latest.current = updated;
    setInput(updated);
    setConfirm(false);
  }

  const save = useCallback((force = false) => {
    if (pending.current) return pending.current;
    if (latest.current === saved.current && (!force || currentRevision.current > 0)) return Promise.resolve(true);
    const operation = (async () => {
      setState("Se salvează…");
      try {
        do {
          const next = latest.current;
          const result = await saveQuote(id, currentRevision.current, next);
          if (result.revision == null) {
            setState("Nesalvată"); setError(result.error ?? "Ciorna nu a putut fi salvată."); return false;
          }
          if (currentRevision.current === 0) window.history.replaceState(null, "", `${root}/${id}`);
          currentRevision.current = result.revision;
          saved.current = next;
        } while (latest.current !== saved.current);
        setState("Salvată"); setError(""); return true;
      } catch {
        setState("Nesalvată"); setError("Ciorna nu a putut fi salvată. Încearcă din nou."); return false;
      } finally { pending.current = null; }
    })();
    pending.current = operation;
    return operation;
  }, [id]);

  useEffect(() => {
    if (reserved || input === saved.current) return;
    const timer = window.setTimeout(() => { void save(); }, 650);
    return () => window.clearTimeout(timer);
  }, [input, reserved, save]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (latest.current !== saved.current) event.preventDefault(); };
    const background = () => { if (document.visibilityState === "hidden" && !reserved) void save(); };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("visibilitychange", background);
    return () => { window.removeEventListener("beforeunload", warn); document.removeEventListener("visibilitychange", background); };
  }, [reserved, save]);

  const byId = new Map(choices.map((item) => [item.id, item]));
  const demand = new Map<string, number>();
  const warnings = new Map<string, string>();
  for (const line of input.lines) {
    if (line.kind === "inventory" && line.itemId) {
      demand.set(line.itemId, (demand.get(line.itemId) ?? 0) + line.quantity * line.conversion / 1000000);
    }
  }
  for (const line of input.lines) {
    if (!line.itemId) continue;
    const choice = byId.get(line.itemId);
    if (!choice) warnings.set(line.key, "Indisponibil / arhivat");
    else if (choice.stock != null && (demand.get(choice.id) ?? 0) > choice.stock) {
      warnings.set(line.key, `Peste stocul total de ${showQuantity.format(choice.stock)} ${choice.stockUnit}`);
    }
  }
  let calculation: ReturnType<typeof calculateQuote> | null = null;
  let invalid = "";
  try { calculation = calculateQuote(input, vatPoints); } catch (reason) { invalid = reason instanceof Error ? reason.message : "Date nevalide."; }
  const ready = Boolean(calculation && issuerReady &&
    input.lines.length && input.lines.every((line) => line.amount != null && line.title.trim() && line.unit.trim() &&
      line.conversion > 0 && (!warnings.has(line.key) || line.kind === "inventory" && line.override)));

  async function preview() {
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    const url = `${root}/${id}/pdf?preview=1`;
    if (!reserved && !await save(true)) { tab?.close(); return; }
    if (tab) tab.location.href = url;
    else location.href = url;
  }

  async function issue() {
    setBusy(true);
    try {
      if (!reserved && !await save(true)) return;
      const result = await issueQuote(id, currentRevision.current);
      if (!result.number) {
        setError(result.error ?? "Emiterea nu a reușit.");
        if (result.reserved) router.refresh();
        return;
      }
      router.replace(`${root}/${id}`);
      router.refresh();
    } finally { setBusy(false); }
  }

  function applyPreset() {
    const preset = presets.find((item) => item.id === presetId);
    if (!preset || latest.current.lines.length + preset.configuration.lines.length > 200) return;
    const seen = new Set(latest.current.lines.flatMap((line) => line.itemId ? [line.itemId] : []));
    const rows = preset.configuration.lines.flatMap((line) => {
      if (line.itemId && seen.has(line.itemId)) return [];
      if (line.itemId) seen.add(line.itemId);
      const choice = line.itemId ? byId.get(line.itemId) : undefined;
      const interval = choice?.durationMinutes ?? undefined;
      const elapsedMinutes = line.elapsedMinutes || interval;
      return [{ ...line, key: crypto.randomUUID(), rateId: choice?.rateId ?? null,
        intervalMinutes: interval, elapsedMinutes, duration: interval && elapsedMinutes ? Math.round(elapsedMinutes * 1000 / interval) : line.duration,
        amount: line.itemId ? choice?.amount ?? null : line.amount, unit: choice?.unit ?? line.unit,
        conversion: choice?.conversion ?? line.conversion, override: false }];
    });
    change({ lines: [...latest.current.lines, ...rows] });
  }

  function addLine(choice?: QuoteChoice, kind: "transport" | "staff" | "custom" = "custom") {
    if (latest.current.lines.length >= 200) return;
    const line = makeQuoteLine(crypto.randomUUID(), choice, kind);
    change({ lines: [...latest.current.lines, line] });
  }

  function setLine(key: string, patch: Partial<QuoteLine>) {
    change({ lines: latest.current.lines.map((line) => line.key === key ? { ...line, ...patch } : line) });
  }

  function moveLine(index: number, delta: number) {
    const rows = [...latest.current.lines];
    const other = index + delta;
    if (other < 0 || other >= rows.length) return;
    [rows[index], rows[other]] = [rows[other], rows[index]];
    change({ lines: rows });
  }

  const totals = calculation?.totals;
  return <main className="mx-auto max-w-[1400px] px-4 pb-14 pt-6 sm:px-7">
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div><Link href={root} className="text-sm text-zinc-400 hover:text-brand" onClick={(event) => {
        if (latest.current === saved.current) return;
        event.preventDefault();
        void save().then((ok) => { if (ok) router.push(root); });
      }}>← Istoric oferte</Link>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">{revises ? "Revizuire ofertă" : "Ofertă comercială"}</h1>
      </div>
      <div className="flex items-center gap-3">
        {!reserved && <a href="#calcul" className="text-sm text-zinc-300 underline underline-offset-4 hover:text-brand lg:hidden">Mergi la calcul</a>}
        <p className="text-sm text-zinc-400" role="status">{state}</p>
      </div>
    </div>
    {error && <p role="alert" className="mb-4 rounded-lg border border-brand/40 p-3 text-sm text-brand">{error}</p>}
    {reserved ? <section className={panel}>
      <p className="mb-4 text-sm text-zinc-300">Oferta are un număr rezervat. Reîncearcă emiterea pentru a salva PDF-ul original.</p>
      <div className="flex flex-wrap gap-2"><button type="button" className={secondary} onClick={() => void preview()}>Previzualizează</button>
        <button type="button" className={primary} disabled={busy} onClick={() => void issue()}>Reia emiterea</button></div>
    </section> : <fieldset disabled={busy} className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(300px,1fr)]">
      <div className="grid min-w-0 gap-4">
        <details className={panel}>
          <summary className="cursor-pointer text-xl font-semibold">Client și eveniment <span className="text-sm font-normal text-zinc-400">· opțional</span></summary>
          <div className={`mt-4 ${fields}`}>
            <Label title="Caută client"><input className={field} type="search" value={clientSearch} onChange={(event) => setClientSearch(event.target.value)} /></Label>
            <Label title="Client"><select className={field} value={input.clientId ?? ""} onChange={(event) => change({ clientId: event.target.value || null })}>
              <option value="">Alege clientul</option>{clientOptions.filter((client) => client.id === input.clientId ||
                normalized(client.name).includes(normalized(clientSearch))).map((client) => <option value={client.id} key={client.id}>{client.name}</option>)}
            </select></Label>
            <Label title="Denumire eveniment"><input className={field} value={input.event} maxLength={200} onChange={(event) => change({ event: event.target.value })} /></Label>
            <Label title="Telefon"><input type="tel" className={field} value={input.phone??""} maxLength={40} onChange={(event)=>change({phone:event.target.value})} /></Label>
            <Label title="Locație"><input className={field} value={input.location} maxLength={300} onChange={(event) => change({ location: event.target.value })} /></Label>
            <Label title="Început"><input type="date" className={field} value={input.start} onChange={(event) => change({ start: event.target.value })} /></Label>
            <Label title="Sfârșit (opțional)"><input type="date" className={field} value={input.end} onChange={(event) => change({ end: event.target.value })} /></Label>
            <Label title="Valabilă până la"><input type="date" className={field} value={input.validUntil} onChange={(event) => change({ validUntil: event.target.value })} /></Label>
          </div>
          <details className="mt-4 border-t border-zinc-800 pt-3" ref={clientForm}>
            <summary className="cursor-pointer py-2 text-sm font-medium hover:text-brand">Adaugă client nou</summary>
            <form className="mt-3 grid gap-3" action={async (form) => {
              const added = await addQuoteClient(form);
              if (!added.client) { setError(added.error ?? "Clientul nu a putut fi adăugat."); return; }
              setClientOptions((old) => [...old, added.client!]);
              setClientSearch("");
              change({ clientId: added.client.id });
              if (clientForm.current) clientForm.current.open = false;
            }}>
              <div className={fields}>
                <TextField name="name" title="Nume / denumire" required max={200} />
                <Label title="Tip"><select name="kind" className={field}><option value="PJ">Persoană juridică</option><option value="PF">Persoană fizică</option></select></Label>
                <TextField name="cui" title="CUI (doar pentru firmă)" max={32} />
                <TextField name="address" title="Adresă de facturare" max={500} />
                <TextField name="email" type="email" title="E-mail" max={254} />
                <TextField name="phone" type="tel" title="Telefon" max={40} />
              </div>
              <button type="submit" className={secondary}>Salvează și selectează clientul</button>
            </form>
          </details>
        </details>
        <Catalog choices={choices} add={(item) => addLine(item)} />
        <section className={panel}>
          <h2 className="text-xl font-semibold">Poziții · {input.lines.length}</h2>
          <div className="my-4 flex flex-wrap gap-2">
            <button type="button" className={secondary} onClick={() => addLine(undefined, "transport")}>Transport</button>
            <button type="button" className={secondary} onClick={() => addLine(undefined, "staff")}>Personal tehnic</button>
            <button type="button" className={secondary} onClick={() => addLine()}>Poziție personalizată</button>
          </div>
          {input.lines.map((line, index) => <QuoteLineForm key={line.key} line={line} index={index} length={input.lines.length}
            warning={warnings.get(line.key)} gross={calculation?.lines[index]?.lineGross} total={calculation?.lines[index]?.total}
            onChange={(patch) => setLine(line.key, patch)} move={(delta) => moveLine(index, delta)}
            remove={() => change({ lines: latest.current.lines.filter(({ key }) => key !== line.key) })} />)}
        </section>
        <details className={panel}>
          <summary className="cursor-pointer text-lg font-semibold">Preseturi</summary>
          <div className={`mt-4 ${fields}`}>
            <Label title="Preset salvat"><select className={field} value={presetId} onChange={(event) => setPresetId(event.target.value)}>
              <option value="">Alege presetul</option>{presets.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select></Label>
            <button type="button" className={`${secondary} self-end`} disabled={!presetId} onClick={applyPreset}>Adaugă pozițiile presetului</button>
            <Label title="Nume pentru preset nou"><input className={field} value={presetName} maxLength={100} onChange={(event) => setPresetName(event.target.value)} /></Label>
            <button type="button" className={`${secondary} self-end`} disabled={!presetName.trim() || !input.lines.length} onClick={async () => {
              const result = await saveQuotePreset(presetName, latest.current);
              if (result.error) setError(result.error);
              else { setPresetName(""); setError(""); router.refresh(); }
            }}>Salvează configurația</button>
          </div>
        </details>
        <details className={panel}>
          <summary className="cursor-pointer text-lg font-semibold">Observații și condiții</summary>
          <div className="mt-4 grid gap-4">
          <Label title="Notițe private · furnizor, disponibilitate, cost"><textarea className={field} rows={3} value={input.privateNotes??""} maxLength={4000} onChange={event=>change({privateNotes:event.target.value})} /></Label>
          <Label title="Observații pentru client"><textarea className={field} rows={3} value={input.remarks} maxLength={4000} onChange={(event) => change({ remarks: event.target.value })} /></Label>
          {input.lines.some(line=>line.kind==="inventory") && <Label title="Condiții de închiriere pentru această ofertă"><textarea className={field} rows={4} value={input.rentalTerms ?? rentalTerm} maxLength={4000} onChange={event=>change({rentalTerms:event.target.value})} /></Label>}
          <Label title="Condiții comerciale"><textarea className={field} rows={4} value={input.conditions} maxLength={4000} onChange={(event) => change({ conditions: event.target.value })} /></Label>
          </div>
        </details>
      </div>
      <aside id="calcul" className={`${panel} grid scroll-mt-4 gap-4 lg:sticky lg:top-4`} aria-label="Totaluri și emitere">
        <h2 className="text-xl font-semibold">Calcul și document</h2>
        <AdjustmentField title="Discount global" value={input.discount}
          onChange={(discount) => change({ discount, ...(discount ? { negotiated: null } : {}) })} />
        {(!input.discount || input.negotiated != null) && <DecimalField title="Total net negociat (opțional, RON)"
          value={input.negotiated} precision={2} max={Number.MAX_SAFE_INTEGER} onChange={(negotiated, invalidAmount) => change({ negotiated: invalidAmount ? -1 : negotiated })} />}
        <AdjustmentField title="Avans" value={input.advance} onChange={(advance) => change({ advance })} />
        <Label title="Format PDF"><select className={field} value={input.mode} onChange={(event) => change({ mode: event.target.value as QuoteInput["mode"] })}>
          <option value="detailed">Detaliat, cu tarife și reduceri</option><option value="global">Global, cu preț final</option>
        </select></Label>
        <p className="text-xs leading-relaxed text-zinc-400">Reducerea globală se aplică după reducerile pe poziții. Stocul este cantitatea totală din inventar.</p>
        {input.lines.some((line) => line.kind === "inventory") && <p className="text-sm leading-relaxed text-zinc-300">{rentalTerm}</p>}
        {!issuerReady && <p className="text-sm text-brand">Completează CUI-ul, registrul, sediul și regimul TVA în <Link
          href="/gestiune?sectiune=societate" className="underline underline-offset-4">Date emitent</Link>.</p>}
        {invalid && <p role="alert" className="text-sm text-brand">{invalid}</p>}
        {totals && <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 border-y border-zinc-700 py-3 text-sm">
          {[
            ["Subtotal după discounturi pe poziții", totals.subtotal], ["Reducere globală", totals.discount], ["Net", totals.net],
            ...(issuerReady && vatPoints > 0 ? [["TVA", totals.vat]] : []), ["Total", totals.gross], ["Avans", totals.advance], ["Rest de plată", totals.due],
          ].map(([label, amount]) => <div className="contents" key={label}>
            <dt className={label === "Total" ? "font-semibold text-brand" : "text-zinc-300"}>{label}</dt>
            <dd className="text-right font-medium tabular-nums">{formatMoney(Number(amount))}</dd>
          </div>)}
        </dl>}
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
          <button type="button" className={secondary} disabled={busy} onClick={() => void save(true)}>Salvează ciorna</button>
          <button type="button" className={secondary} disabled={busy} onClick={async ()=>{
            setBusy(true);
            try {
              if (!await save(true)) return;
              const copy=await saveQuoteVariant(crypto.randomUUID(),latest.current);
              if (copy.id) router.push(root+"/"+copy.id);
              else setError(copy.error??"Varianta nu a putut fi salvată.");
            } finally {setBusy(false);}
          }}>Duplică pentru o variantă</button>
          <button type="button" className={secondary} disabled={!calculation || busy} onClick={() => void preview()}>Previzualizează PDF</button>
        </div>
        <label className="flex min-h-11 items-center gap-3 text-sm text-zinc-300">
          <input type="checkbox" className="size-4 accent-brand" checked={confirm} disabled={!ready || busy}
            onChange={(event) => setConfirm(event.target.checked)} /> Confirm emiterea acestei versiuni.
        </label>
        {!ready&&<p className="text-sm text-zinc-400">Pentru emitere sunt necesare profilul emitentului și poziții cu tarif. Poți previzualiza ciorna între timp.</p>}
        <button type="button" className={primary} disabled={!ready || !confirm || busy} onClick={() => void issue()}>
          {busy ? "Se emite…" : "Emite oferta"}
        </button>
      </aside>
    </fieldset>}
  </main>;
}
