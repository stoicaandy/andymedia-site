import { rental, canApprove } from "@/lib/business/operations";
import Operations from "./Operations";
import { approveProposals } from "./actions";
import reviewNotes from "@/lib/business/rate-history-notes.json";
import { SettingsPanel } from "./SettingsPanel";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireBusinessAdmin } from "@/lib/business/server";
import { canSyncInventory, readInventorySnapshot } from "@/lib/business/inventory";
import { billingUnits, type AuxiliaryService, type Client, type Company, type Inventory, type Rate } from "@/lib/business/database";
import { formatMoney } from "@/lib/business/money";
import { saveClient, saveCompany, saveRate, saveService, setModelRetirement, retryIntake, syncInventory } from "./actions";
import BulkRates from "./BulkRates";
import { editorialModules, rentalTerm, settingsModules } from "@/lib/business/platform";
import { localEditorialPath } from "@/lib/business/editorial-store";
import { businessDate, Check, DurationFields, field, fields, Label, Notes, Notice, panel, primary, secondary, TextField } from "./ui";

export const dynamic = "force-dynamic";
const unitReview = new Set(reviewNotes.filter(row=>row.review).map(row=>row.number));
const root = "/gestiune";
const navigation = [
  ["panou", "Panou"], ["inventar", "Inventar"], ["tarife", "Tarife"], ["servicii", "Servicii auxiliare"],
  ["clienti", "Clienți"], ["societate", "Companie"], ["istoric", "Istoric oferte"],
  ["comercial", "Setări comerciale"], ["administrativ", "Setări"],
  ["utilizatori","Utilizatori și permisiuni"], ["identitate","Identitate vizuală"],
  ["numerotare","Numerotarea documentelor"], ["integrari","Integrări"], ["securitate","Backup și securitate"],
] as const;
type Section = typeof navigation[number][0];
type Database = Awaited<ReturnType<typeof requireBusinessAdmin>>;
type Input = { sectiune?: string; stare?: string; pozitie?: string; pagina?: string; demo?: string };
const stockLabels = { piece: "buc.", "square-metre": "m²", "linear-metre": "m" };
const stockNumber = new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 3 });
const statuses = { draft: "Propunere", active: "Activ", retired: "Înlocuit" };

function data<T>(result: { data: T; error: unknown }) {
  if (result.error) throw new Error("Gestiunea nu a putut încărca datele.");
  return result.data;
}

function sectionUrl(section: Section, item?: string) {
  if (section === "istoric") return "/gestiune/oferte";
  return `${root}?sectiune=${section}${item ? `&pozitie=${encodeURIComponent(item)}` : ""}`;
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-sm leading-relaxed text-zinc-400">{children}</p>;
}

const quick = [["Ofertă nouă","/gestiune/oferte/noua"],["Adaugă echipament","/gestiune/logistica#adauga"],
  ["Imprimă etichete QR","/gestiune/etichete"],["Scanează echipament","/gestiune/unitati#scanare"],
  ["Calculator LED","/gestiune/loturi-led"],["Eveniment nou","/gestiune/productie?nou=1#eveniment"],
  ["Generează listă de tarife","/gestiune/tarife/lista"],["Editează website","/gestiune/website"]];

function SettingsLinks() {
  return <section className={panel}>
    <h2 className="text-xl font-semibold"><Link href="/gestiune?sectiune=administrativ">Setări</Link></h2>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">{settingsModules.map(({href,label,detail}) =>
      <Link key={href} href={href} className="min-w-0 rounded-xl border border-white/15 p-4 hover:border-brand focus-visible:outline-brand">
        <strong className="text-brand">{label}</strong><span className="mt-1 block text-sm text-zinc-300">{detail}</span>
      </Link>)}</div>
  </section>;
}

function Dashboard({db}:{db:Database}) {
  const areas=[
    {title:"Tarife și oferte",links:[quick[0],["Lista de tarife","/gestiune?sectiune=tarife"],["Ofertele mele","/gestiune/oferte"]]},
    {title:"Solicitări, evenimente și calendar",links:[["Fișă nouă",quick[5][1]],["Calendar și solicitări","/gestiune/productie"]]},
    {title:"Inventar și etichete QR",links:[["Deschide inventarul","/gestiune?sectiune=inventar"],quick[1],quick[2],quick[3],quick[4]]},
    {title:"De încasat și de plătit",links:[["Vezi sumele pe evenimente","/gestiune/productie?calendar=finance#solduri"]]},
  ];
  return <div className="grid gap-4">
  <Operations db={db} />
  <details><summary className="cursor-pointer py-3 text-brand">Toate scurtăturile și modulele</summary>
  <div className="grid gap-3 sm:grid-cols-2">
    {areas.map(area=><section className={panel} key={area.title}>
      <h2 className="text-xl font-semibold">{area.title}</h2>
      <div className="mt-4 flex flex-wrap gap-2">{area.links.map(([title,href],index)=>
        <Link className={index===0?primary:secondary} key={href} href={href}>{title}</Link>)}</div>
    </section>)}
  </div>
  {localEditorialPath()&&<Link className={secondary+" justify-self-start"} href="/gestiune?demo=1">Verifică demo-ul</Link>}
  <section className={panel} id="website">
    <h2 className="text-xl font-medium"><Link href="/gestiune/website">Website →</Link></h2>
    <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{editorialModules.map(({ key, label }) => <Link className={secondary} key={key} href={`/gestiune/editorial/${key}`}>{label}</Link>)}</div>
  </section>
  <SettingsLinks />
  </details>
  </div>;
}

async function InventoryPanel({ db }: { db: Database }) {
  const [inventoryResult,unitResult]=await Promise.all([
    db.from("business_inventory").select("*").order("inventory_number"),
    db.rpc("business_units",{p_operation:"list",p_data:{}}),
  ]);
  const source=canSyncInventory()?await readInventorySnapshot().catch(()=>null):null;
  const {data:review}=await db.rpc("business_sync_review",{p_data:source?{mode:"review",...source}:{mode:"status"}});
  const last=review?.succeeded_at??review?.observed_at;
  const problems:Record<string,string>={source:"Sursa nu răspunde. Verifică accesul Sanity.",empty:"Catalogul este gol sau depășește limita. Aplicarea este blocată.",identity:"Identificator duplicat, sursă diferită sau revizie incompatibilă. Verifică numerele de inventar.",changed:"Datele s-au schimbat. Verifică din nou diferențele.",invalid:"Date incompatibile cu regulile inventarului."};
  const actionNames={new:"Adăugare",archive:"Arhivare",update:"Actualizare",conflict:"Conflict"};
  const show=(a:unknown[]|null)=>a?a.slice(0,4).join(" · ")+(a[4]?" · arhivat":" · activ"):"—";
  const inventory=data(inventoryResult)??[];
  const active=inventory.filter(item=>!item.archived);
  const old=inventory.filter(item=>item.archived);
  const activeIds=new Set(active.map(item=>item.id));
  const units=data(unitResult)?.units??[];
  const unavailable=units.filter(unit=>activeIds.has(unit.inventory_id)&&["fault","maintenance"].includes(unit.technical));
  return <div className="grid gap-4">
    <div className="flex flex-wrap gap-2"><Link className={primary} href="/gestiune/logistica#adauga">Adaugă echipament</Link>
      <Link className={secondary} href="/gestiune/etichete">Etichete QR</Link></div>
    {unavailable.length>0&&<section className={panel}>
      <h2 className="font-semibold">Indisponibile</h2>
      <ul className="mt-2 grid gap-2">{unavailable.map(unit=><li key={unit.id}><Link className="underline" href={"/gestiune/unitati?id="+unit.id}>
        {unit.unit_number} · {unit.title}
      </Link></li>)}</ul>
    </section>}
    <section className={`${panel} flex flex-wrap items-end justify-between gap-4`}>
      <div className="max-w-lg"><h2 className="font-semibold">Catalog Sanity</h2>
        <p className="mt-2 text-sm text-zinc-400">Sincronizarea actualizează datele tehnice după identificator. Modelele retrase rămân arhivate în evidență.</p>
        {!canSyncInventory() && <p className="mt-2 text-sm text-zinc-400">Sursa de sincronizare nu este configurată.</p>}
      </div>
      <div className="min-w-0 space-y-3">
        <p>Ultima sincronizare reușită · {last?new Date(last).toLocaleString("ro-RO",{timeZone:"Europe/Bucharest"}):"Nicio confirmare"}</p>
        {review?.last_error&&<p role="alert">Ultima eroare · {new Date(review.failed_at!).toLocaleString("ro-RO",{timeZone:"Europe/Bucharest"})} · {problems[review.last_error]}</p>}
        {!review||!source?<p role="alert">{!review?"Monitorul nu este disponibil.":problems[review.issue??"source"]}</p>:<>
          {review.issue&&<p role="alert">{problems[review.issue]}</p>}
          <p>{review.diff?.length??0} diferențe între inventar și catalogul publicat</p>
          <form action={syncInventory} className="grid gap-3">
            <input type="hidden" name="fingerprint" value={review.fingerprint}/>
            {!!review.diff?.length&&<><ul className="max-h-80 divide-y divide-white/20 overflow-auto">{review.diff.map((item,index)=><li className="py-2 text-sm" key={item.id+index}>
              <strong>#{item.num} · {actionNames[item.action]}</strong> <span className="break-all">{item.id}</span><p>PRO · {show(item.before)}</p><p>Sanity · {show(item.after)}</p></li>)}</ul>
              <label><input type="checkbox" name="verified" required /> Am verificat diferențele, inclusiv arhivările</label></>}
            <button className={primary} disabled={Boolean(review.issue)}>{review.diff?.length?"Aplică modificările verificate":"Confirmă sincronizarea"}</button>
          </form>
        </>}
        {review?.pending?.map(item=><form action={retryIntake} key={item.id}>
          <input type="hidden" name="id" value={item.id}/><button className={secondary}>Reia achiziția neaplicată · {item.title}</button></form>)}
        <a className="block underline" href="/gestiune?sectiune=inventar">Reia comparația</a>
      </div>
    </section>
    <section className={panel} aria-label="Modele în inventar">
      {!active.length ? <Empty>Inventarul activ este gol.</Empty> : <ul className="divide-y divide-zinc-800">
        {active.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
          <div className="min-w-0">
            <p className="break-words font-medium">#{item.inventory_number} · {item.title}</p>
            {rental(item)&&unitReview.has(item.inventory_number) && <p className="text-sm text-amber-300">Verifică unitatea istorică{item.inventory_number===10 && " · fără tarif separat, verifică asocierea cu #11"}</p>}
            <div className="flex flex-wrap gap-4 py-2 text-sm text-brand">
              {rental(item)&&item.sanity_id&&item.asset_public!==false&&<Link href={"/gestiune/editorial/echipamente?id="+encodeURIComponent(item.sanity_id)}>Fișă website</Link>}
              {!rental(item)&&<span>Fără închiriere</span>}
              <Link href={"/gestiune/patrimoniu?id="+item.id}>Fișă și vizibilitate</Link>
              <Link href={"/gestiune/logistica?model="+item.id}>Loturi și flightcase-uri</Link>
            </div>
            <p className="mt-1 text-sm text-zinc-400">{[item.category, `${stockNumber.format(Number(item.stock_quantity))} ${stockLabels[item.stock_unit]}`, item.archived ? "Arhivat" : null].filter(Boolean).join(" · ")}</p>
          </div>
          {!item.archived && <div className="flex flex-wrap gap-2">
            {item.stock_unit==="piece"&&<Link className={secondary} href={"/gestiune/logistica?model="+item.id+"#stoc"}>Adaugă la stoc</Link>}
            <Link className={secondary} href={sectionUrl("tarife", item.id)}>{rental(item)?"Tarife și istoric":"Istoric"}</Link>
            <details><summary className="cursor-pointer">Opțiuni</summary>
              <form action={setModelRetirement} className="mt-2">
                <input type="hidden" name="id" value={item.id} />
                <button className={secondary} name="status" value="retire">Retrage din inventarul activ</button>
              </form>
            </details>
          </div>}
        </li>)}
      </ul>}
    </section>
    {old.length>0&&<details className={panel}><summary className="cursor-pointer">Modele retrase ({old.length})</summary>
      <ul className="mt-2 divide-y divide-white/10">{old.map(item=><li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
        <span>#{item.inventory_number} · {item.title}</span>
        {item.operator_retired_at&&<form action={setModelRetirement}>
          <input type="hidden" name="id" value={item.id} /><button className={secondary} name="status" value="restore">Readu în inventar</button>
        </form>}
      </li>)}</ul>
    </details>}
  </div>;
}

function ServiceForm({ service }: { service?: AuxiliaryService }) {
  return <form className="mt-4 grid gap-3" action={saveService}>
    {service && <input type="hidden" name="id" value={service.id} />}
    <TextField name="name" title="Denumire serviciu" value={service?.name} max={150} required />
    <Notes name="notes" title="Condiții de prestare" value={service?.notes} />
    {service && <Check name="archived" title="Arhivat" checked={service.archived} />}
    <button className={primary} type="submit">{service ? "Salvează serviciul" : "Adaugă serviciul"}</button>
  </form>;
}

async function ServicesPanel({ db }: { db: Database }) {
  const services = data(await db.from("business_services").select("*").order("archived").order("name")) ?? [];
  return <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <section className={panel}><h2 className="text-xl font-semibold">Serviciu nou</h2><ServiceForm /></section>
    <section className={panel}><h2 className="mb-3 text-xl font-semibold">Servicii existente</h2>
      {!services.length && <Empty>Nu există servicii auxiliare.</Empty>}
      {services.map((service) => <details className="border-t border-zinc-800 py-3" key={service.id}>
        <summary className="cursor-pointer break-words py-2 font-medium">{service.name}{service.archived && " · arhivat"}</summary>
        <ServiceForm service={service} />
        {!service.archived && <Link className={`${secondary} mt-3`} href={sectionUrl("tarife", service.id)}>Tarife</Link>}
      </details>)}
    </section>
  </div>;
}

type RateTarget = { id: string; label: string; group: string; kind: "inventory" | "service"; internal?:boolean; archived: boolean };
function rateTargets(inventory: Inventory[], services: AuxiliaryService[]): RateTarget[] {
  return [
    ...inventory.map((item): RateTarget => ({ id: item.id, label: `#${item.inventory_number} · ${item.title}`,
      group: item.category || "Echipamente fără categorie", kind: "inventory", internal: !rental(item), archived: item.archived })),
    ...services.map((item): RateTarget => ({ id: item.id, label: item.name, group: "Servicii auxiliare", kind: "service", archived: item.archived })),
  ];
}

function RateForm({ target, current, active }: { target: RateTarget; current?: Rate; active?: Rate }) {
  return <form action={saveRate} className="mt-5 grid gap-4">
    <input type="hidden" name={target.kind === "inventory" ? "inventory_id" : "service_id"} value={target.id} />
    {current && <input type="hidden" name="previous_id" value={current.id} />}
    {current?.unit_review && <p className="text-amber-300">De confirmat · {current.unit_review}</p>}
    {active && <p className="text-sm text-zinc-300">Tarif activ · {formatMoney(active.amount_bani)} / {active.billing_unit}</p>}
    <div className={fields}>
      <Label title="Tarif (RON)"><input className={field} name="amount" inputMode="decimal" maxLength={14} required
        defaultValue={current ? (current.amount_bani / 100).toFixed(2) : ""} /></Label>
      <Label title="Unitate facturabilă"><select name="billing_unit" className={field} defaultValue={current?.unit_review ? "" : current?.billing_unit ?? ""} required>
        <option value="" disabled>Alege unitatea</option>
        {billingUnits.map((unit) => <option key={unit}>{unit}</option>)}
      </select></Label>
      <Label title="Unități fizice / unitate facturată"><input name="conversion" className={field} inputMode="decimal"
        defaultValue={current?.units_per_billing ?? 1} required /></Label>
        <DurationFields name="duration" maximumHours={target.kind==="inventory"?24:undefined} value={current?.duration_minutes ?? (target.kind === "inventory" ? 1440 : undefined)} />
    </div>
    <Notes name="conditions" title="Condiții tarifare" value={current?.conditions} />
    <Check name="confirm_activation" title="Confirm înlocuirea sau activarea tarifului standard." />
    <div className="flex flex-wrap gap-2">
      <button type="submit" name="operation" value="draft" className={primary}>Salvează propunerea</button>
      <button type="submit" name="operation" value="activate" className={secondary}>Activează tariful</button>
    </div>
  </form>;
}

async function RatesPanel({ db, selected }: { db: Database; selected?: string }) {
  const [inventory, services, latest, activeRates] = await Promise.all([
    db.from("business_inventory").select("*").order("inventory_number"),
    db.from("business_services").select("*").order("name"),
    db.from("business_latest_rates").select("*"),
    db.from("business_rates").select("*").eq("status", "active"),
  ]);
  const targets = rateTargets(data(inventory) ?? [], data(services) ?? []);
  const indexed = new Map((data(latest) ?? []).map((rate) => [rate.inventory_id ?? rate.service_id, rate]));
  const activeByTarget = new Map((data(activeRates) ?? []).map((rate) => [rate.inventory_id ?? rate.service_id, rate]));
  const target = targets.find((item) => item.id === selected);
  const history = target ? data(await db.from("business_rates").select("*")
    .eq(target.kind === "inventory" ? "inventory_id" : "service_id", target.id)
    .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(50)) ?? [] : [];
  const choices = targets.flatMap((item) => {
    const rate = activeByTarget.get(item.id);
    return (!item.internal && !item.archived && rate) ? [{
      id: rate.id, label: item.label, unit: rate.billing_unit, group: item.group, amount: rate.amount_bani,
    }] : [];
  });
  const proposals = targets.flatMap(item=>{
    const rate=indexed.get(item.id);
    return !item.archived && !item.internal && rate && canApprove(rate) ? [{item,rate}] : [];
  });
  const state=(item:RateTarget)=>{
    const row=indexed.get(item.id);
    if (item.archived) return "Arhivat";
    if (item.internal) return "Fără închiriere";
    const active=activeByTarget.has(item.id);
    return [active?"Activ":"Fără tarif activ", row?.historical_2026?"Istoric":row?.status==="draft"?"Propunere":"",row?.unit_review?"Unitate de verificat":""].filter(Boolean).join(" · ");
  };
  return <div className="grid items-start gap-4 xl:grid-cols-2">
    <div className="grid gap-4">
      <section className={panel}>
        <h2 className="text-xl font-semibold">Tarif individual</h2>
        {targets.length ? <form action={root} method="get" className="mt-4 flex flex-wrap items-end gap-3">
          <input type="hidden" name="sectiune" value="tarife" />
          <div className="min-w-0 flex-1 basis-52"><Label title="Echipament sau serviciu">
            <select className={field} name="pozitie" defaultValue={target?.id ?? ""} required>
              <option value="" disabled>Alege o poziție</option>
              {targets.map((item) => <option key={item.id} value={item.id}>{item.label} · {state(item)}</option>)}
            </select>
          </Label></div>
          <button type="submit" className={secondary}>Deschide</button>
        </form> : <div className="mt-4"><Empty>Sincronizează inventarul sau adaugă un serviciu auxiliar.</Empty></div>}
        {target && inventory.data?.some(row=>row.id===target.id && row.inventory_number===10) && !indexed.has(target.id) && <p className="mt-4 text-amber-300">Fără tarif separat. Confirmă facturarea cu #11 sau separat.</p>}
        {target && <p className="mt-4 text-brand">{state(target)}{target.kind==="inventory" && !target.internal && " · Închiriere până la 24 h"}</p>}
        {target && !target.archived && !target.internal && <RateForm key={indexed.get(target.id)?.id ?? target.id}
          target={target} current={indexed.get(target.id)} active={activeByTarget.get(target.id)} />}
      </section>
      {target && <section className={panel}>
        <h2 className="text-lg font-semibold">Versiuni tarifare</h2>
        {history.length ? <ul className="mt-3 divide-y divide-zinc-800">
          {history.map((rate) => <li key={rate.id} className="flex flex-wrap justify-between gap-3 py-2.5 text-sm">
            <span>{formatMoney(rate.amount_bani)} / {rate.unit_review ? "unitate de confirmat" : rate.billing_unit}</span>
            <span className="text-zinc-400">{rate.historical_2026 ? "Istoric 2026" : statuses[rate.status]} · {businessDate.format(new Date(rate.created_at))}</span>
          </li>)}
        </ul> : <div className="mt-3"><Empty>Poziția nu are versiuni tarifare.</Empty></div>}
      </section>}
    </div>
    <div className="grid gap-4">
      <section className={panel}>
        <h2 className="text-xl font-semibold">Propuneri de aprobat · {proposals.length}</h2>
        <p className="my-3 text-sm text-zinc-300">Istoricul și pozițiile cu unitate incertă se verifică individual. Închirierea standard acoperă maximum 24 de ore.</p>
        {proposals.length>0 && <form action={approveProposals} className="grid gap-4">
          <div className="max-h-96 divide-y divide-white/10 overflow-auto">
            {proposals.map(({item,rate})=><label key={rate.id} className="flex items-start gap-3 py-3 text-sm">
              <input type="checkbox" name="proposal" value={rate.id} className="mt-1 size-4 shrink-0 accent-brand" />
              <span>{item.label}<strong className="block text-brand">{formatMoney(rate.amount_bani)} / {rate.billing_unit}</strong>
                {rate.units_per_billing} unități fizice · {rate.duration_minutes ? rate.duration_minutes+" min" : rate.inventory_id ? "24 h standard" : "Fără durată"}
                {rate.conditions && <span className="block">{rate.conditions}</span>}
                {activeByTarget.has(item.id) && <span className="block">Înlocuiește {formatMoney(activeByTarget.get(item.id)!.amount_bani)}</span>}
              </span>
            </label>)}
          </div>
          <label><input type="checkbox" required name="confirm"/> Confirm tarifele, duratele și înlocuirea tarifelor active pentru selecție.</label>
          <button className={primary}>Aprobă selecția</button>
        </form>}
      </section>
      {choices.length>0 && <BulkRates choices={choices} />}
    </div>
  </div>;
}

function ClientForm({ client }: { client?: Client }) {
  return <form action={saveClient} className="mt-4 grid gap-4">
    {client && <input type="hidden" name="id" value={client.id} />}
    <div className={fields}>
      <Label title="Tip client"><select className={field} name="kind" defaultValue={client?.kind ?? "PJ"}>
        <option value="PJ">Persoană juridică</option><option value="PF">Persoană fizică</option>
      </select></Label>
      <TextField name="name" title="Nume / denumire" max={200} required value={client?.name} />
      <TextField name="tax_id" title="CUI (pentru firmă)" max={32} value={client?.tax_id} />
      <TextField name="registration_no" title="Registrul Comerțului (pentru firmă)" max={64} value={client?.registration_no} />
      <TextField name="contact_name" title="Persoană de contact" max={150} value={client?.contact_name} />
      <TextField name="phone" title="Telefon" type="tel" max={40} value={client?.phone} />
      <TextField name="email" title="E-mail" type="email" max={254} value={client?.email} />
      <TextField name="billing_address" title="Adresă de facturare" max={500} value={client?.billing_address} />
    </div>
    <Notes name="notes" title="Note private" value={client?.notes} />
    {client && <Check name="archived" title="Arhivat" checked={client.archived} />}
    <button className={primary} type="submit">{client ? "Salvează clientul" : "Adaugă clientul"}</button>
  </form>;
}

async function ClientsPanel({ db, page }: { db: Database; page: number }) {
  const pageSize = 25;
  const first = (page - 1) * pageSize;
  const result = await db.from("business_clients").select("*", { count: "exact" })
    .order("archived").order("name").order("id").range(first, first + pageSize - 1);
  const clients = data(result) ?? [];
  return <div className="grid items-start gap-4 xl:grid-cols-2">
    <section className={panel}><h2 className="text-xl font-semibold">Client nou</h2><ClientForm /></section>
    <section className={panel}><h2 className="mb-3 text-xl font-semibold">Clienți existenți</h2>
      {!clients.length && <Empty>Nu există clienți pe această pagină.</Empty>}
      {clients.map((client) => <details className="border-t border-zinc-800 py-3" key={client.id}>
        <summary className="cursor-pointer break-words py-2 font-medium">{client.name}<span className="ml-2 text-sm font-normal text-zinc-400">{client.kind}{client.archived && " · arhivat"}</span></summary>
        <ClientForm client={client} />
      </details>)}
      <div className="flex flex-wrap gap-2">
        {page > 1 && <Link className={secondary} href={`${sectionUrl("clienti")}&pagina=${page - 1}`}>Pagina anterioară</Link>}
        {(result.count ?? 0) > first + pageSize && <Link className={secondary} href={`${sectionUrl("clienti")}&pagina=${page + 1}`}>Pagina următoare</Link>}
      </div>
    </section>
  </div>;
}

function CompanyForm({ company }: { company?: Company | null }) {
  return <section className={panel}><form action={saveCompany} className="grid gap-4">
    <div className={fields}>
      <TextField name="name" title="Denumire emitent" value={company?.name} max={200} required />
      <TextField name="tax_id" title="CUI" value={company?.tax_id} max={32} />
      <TextField name="registration_no" title="Registrul Comerțului" value={company?.registration_no} max={64} />
      <TextField name="billing_address" title="Sediu social" value={company?.billing_address} max={500} />
      <TextField name="bank" title="Bancă" value={company?.bank} max={120} />
      <TextField name="iban" title="IBAN" value={company?.iban} max={42} />
      <TextField name="email" title="E-mail" type="email" value={company?.email} max={254} />
      <TextField name="phone" title="Telefon" type="tel" value={company?.phone} max={40} />
      <div id="comercial" className="col-span-full scroll-mt-28 text-xl">Setări comerciale</div>
      <Label title="Regim TVA"><select className={field} name="vat_registered"
        defaultValue={company?.vat_registered == null ? "pending" : company.vat_registered ? "yes" : "no"}>
        <option value="pending">De confirmat</option><option value="yes">Înregistrat în scopuri de TVA</option>
        <option value="no">Neînregistrat în scopuri de TVA</option>
      </select></Label>
      <Label title="Cotă TVA (%)"><input className={field} name="vat_rate" inputMode="decimal"
        defaultValue={company?.vat_basis_points == null ? "" : company.vat_basis_points / 100} /></Label>
    </div>
    <Notes name="conditions" title="Condiții comerciale" max={4000} value={company?.conditions} />
    <Notes name="rental_terms" title="Condiții standard de închiriere" max={4000} value={company?.rental_terms || rentalTerm} />
    <button type="submit" className={`${primary} justify-self-start`}>Salvează datele emitentului</button>
  </form></section>;
}

export default async function BusinessPage({ searchParams }: { searchParams: Promise<Input> }) {
  const db = await requireBusinessAdmin();
  const input = await searchParams;
  if(input.demo==="1" && localEditorialPath()) return <main className="grid gap-5 p-4 sm:p-8">
    <h1 className="text-3xl font-semibold">Verifică demo-ul</h1>
    <nav className="grid gap-3 sm:grid-cols-2" aria-label="Operațiuni de probă">
      {[...quick,["Încarcă fotografia unui artist","/gestiune/editorial/parteneri?id=nou"],["Echipe și parc auto","/gestiune/echipe"]].map(([label,href])=>
        <Link key={href} href={href} className={secondary}>{label}</Link>)}
    </nav>
    <p className="text-sm text-zinc-400">Pentru proba tehnicianului, deconectează-te și intră cu tech@example.test și parola demonstrativă.</p>
  </main>;
  const [section, title] = navigation.find(([key]) => key === input.sectiune) ?? navigation[0];
  if (section === "istoric") redirect("/gestiune/oferte");
  const requestedPage = Number(input.pagina);
  const page = Number.isSafeInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 10000 ? requestedPage : 1;
  return <main className="min-w-0 px-4 py-6 sm:px-7 lg:px-8 lg:py-8">
        {settingsModules.some(item=>item.href===sectionUrl(section)) && <Link className="mb-4 inline-block text-brand" href="/gestiune?sectiune=administrativ">← Toate setările</Link>}
        <h1 className="mb-5 text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
        <Notice state={input.stare} />
        {section === "panou" && <Dashboard db={db} />}
        {section === "inventar" && <InventoryPanel db={db} />}
        {section === "tarife" && <>
          <Link className={`${primary} mb-4`} href="/gestiune/tarife/lista">Generează listă completă de tarife PDF</Link>
          <RatesPanel db={db} selected={input.pozitie} />
        </>}
        {section === "servicii" && <ServicesPanel db={db} />}
        {section === "clienti" && <ClientsPanel db={db} page={page} />}
        {section === "societate" && <CompanyForm company={data(await db.from("business_company").select("*").maybeSingle())} />}
        {section === "administrativ" && <SettingsLinks />}
        {["integrari","identitate","securitate","comercial","numerotare","utilizatori"].includes(section) &&
          <SettingsPanel section={section} db={db} />}
  </main>;
}
