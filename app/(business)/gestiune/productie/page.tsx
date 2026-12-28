import { logisticsWindow, localMinute } from "@/lib/business/logistics-window";
import {categories,projectFinance} from "@/lib/business/finance";
import Link from "next/link";
import { requireBusinessAdmin } from "@/lib/business/server";
import { crewStatus } from "@/lib/business/staff";
import { formatMoney } from "@/lib/business/money";
import { formatDuration } from "@/lib/business/duration";
import { DurationFields, field, fields, Label, Notes, Notice, panel, primary, secondary, TextField } from "../ui";
import { reserveEventDay, saveEventResource, saveProduction } from "./actions";
import QuickEvent from "./QuickEvent";

const path = "/gestiune/productie";
export const dynamic = "force-dynamic";
const when = new Intl.DateTimeFormat("ro-RO", { timeZone: "Europe/Bucharest", dateStyle: "medium", timeStyle: "short" });
const time = new Intl.DateTimeFormat("ro-RO",{timeZone:"Europe/Bucharest",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
const isoDay = new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Bucharest",year:"numeric",month:"2-digit",day:"2-digit"});
const calendarDay = new Intl.DateTimeFormat("ro-RO",{timeZone:"Europe/Bucharest",dateStyle:"medium"});
const statuses = { planned: "Planificat", confirmed: "Confirmat", completed: "Închis", cancelled: "Anulat" };
const calendarFilters = { all: "Toate", confirmed: "Confirmate", planned: "Planificate", unstaffed: "Fără personal", finance:"Solduri" };
const scheduleKinds = { transport: "Transport", montaj: "Montaj", probe: "Probe", spectacol: "Spectacol",
  demontaj: "Demontaj", personal: "Personal tehnic", logistica: "Logistică" };
const number = (bani: number | null) => bani == null ? "" : (bani / 100).toFixed(2);

function Target({ operation, id }: { operation: string; id?: string }) {
  return <><input type="hidden" name="operation" value={operation} />{id && <input type="hidden" name="id" value={id} />}</>;
}

export default async function ProductionPage({ searchParams }: { searchParams: Promise<{ id?: string; quote?: string; stare?: string; calendar?: string; nou?: string; echipa?:string }> }) {
  const db = await requireBusinessAdmin();
  const args = await searchParams;
  const [results, inventory] = await Promise.all([
    db.rpc("business_production", { p_operation: "list", p_data: {} }),
    db.from("business_inventory").select("id,inventory_number,title,stock_quantity").eq("archived", false).order("inventory_number"),
  ]);
  if (!results.data || results.error || !inventory.data || inventory.error) throw new Error("Gestiunea producției nu este disponibilă.");
  const { projects, suppliers, costs, payments, reservations, schedule } = results.data;
  const current = projects.find(project => project.id === args.id);
  const accepted=current?.quote_id?await db.from("business_quotes").select("issued_document").eq("id",current.quote_id).maybeSingle():null;
  const offerLines=accepted?.data?.issued_document?.lines??[];
  const lineQuantity=new Intl.NumberFormat("ro-RO",{maximumFractionDigits:3});
  const filter = args.calendar && Object.hasOwn(calendarFilters,args.calendar) ? args.calendar : "all";
  const staff = current || ["unstaffed","finance"].includes(filter) ? await db.rpc("business_staff", { p_operation: "list", p_data: {} }) : null;
  if (staff?.error) throw new Error("Programul echipei nu este disponibil.");
  const assignments = staff?.data?.assignments ?? [];
  const staffed = new Set(assignments.filter(item => !["declined","cancelled"].includes(item.status)).map(item => item.project_id));
  const events = projects.filter(project => filter === "all" ||
    (filter === "unstaffed" ? ["planned","confirmed"].includes(project.status) && !staffed.has(project.id) : project.status === filter));
  const projectDay=(project:typeof projects[number])=>project.event_day??(project.starts?isoDay.format(new Date(project.starts)):"");
  const dated=events.filter(project=>project.starts||project.event_day).sort((a,b)=>
    projectDay(a).localeCompare(projectDay(b))||(a.starts??"").localeCompare(b.starts??""));
  const undated=events.filter(project=>!project.starts&&!project.event_day);
  const crew = assignments.filter(item => item.project_id === current?.id);
  const activeCrew=crew.filter(item=>!["declined","cancelled","completed"].includes(item.status));
  const people=staff?.data?.people??[];
  const vehicles=staff?.data?.vehicles??[];
  const peopleOptions=people.filter(person=>person.access!=="suspended").map(person=><option key={person.id} value={person.id}>{person.name}</option>);
  const crewIds = new Set(crew.map(item => item.id));
  const crewCash = staff?.data?.cash?.filter(item => crewIds.has(item.assignment_id)) ?? [];
  const plannedFees = crew.filter(item => !["declined", "cancelled"].includes(item.status))
    .reduce((sum, item) => sum + (item.fee_estimate ?? item.fee ?? 0), 0);
  const crewPaid = crewCash.filter(item => item.kind === "payment").reduce((sum, item) => sum + item.amount, 0);
  const crewExpenses = crewCash.filter(item => item.kind !== "payment").reduce((sum, item) => sum + item.amount, 0);
  const quote = args.quote && /^[a-f0-9-]{36}$/i.test(args.quote) ? args.quote : undefined;
  const supplierOptions = (selected?: string | null) => <Label title="Furnizor / subcontractor">
    <select name="supplier" className={field} defaultValue={selected ?? ""}>
      <option value="">Resurse proprii</option>
      {suppliers.map(supplier => <option value={supplier.id} key={supplier.id}>{supplier.name}</option>)}
    </select>
  </Label>;
  const planned = costs.filter(cost => cost.project_id === current?.id);
  const booked = reservations.filter(reservation => reservation.project_id === current?.id);
  const window=current ? logisticsWindow(current.id,schedule,staff?.data?.vehiclesBooked) : null;
  const uncovered=window ? booked.filter(row=>!row.supplier_id && (Date.parse(row.starts)>window.start || Date.parse(row.ends)<window.end)) : [];
  const from=current?.starts && window ? Math.min(Date.parse(current.starts),window.start) : window?.start;
  const until=current?.ends && window ? Math.max(Date.parse(current.ends),window.end) : window?.end;
  const paid = payments.filter(payment => payment.project_id === current?.id);
  const received = paid.reduce((sum,payment) => sum + payment.amount,0);
  const externalSuppliers=[...booked,...schedule.filter(s=>s.project_id===current?.id)].flatMap(item=>item.supplier_id?[item.supplier_id]:[]);
  const finance=current?projectFinance(current,planned,crew,crewCash,received,externalSuppliers):null;
  return <main className="grid gap-5 p-4 sm:p-8">
    <h1 className="text-3xl font-semibold">Proiecte, calendar și furnizori</h1>
    <Notice state={args.stare} />
    {args.stare==="duplicat"&&<p role="alert">Referința există deja. Verifică poziția și cheltuielile echipei.</p>}
    {args.stare === "stoc" && <p role="alert" className="text-brand">Stocul propriu nu acoperă rezervările suprapuse. Ajustează intervalul sau adaugă un furnizor.</p>}
    {filter!=="finance"&&<section className={panel}>
      <h2 className="text-xl font-medium">Calendarul proiectelor</h2>
      <nav className="mt-3 flex flex-wrap gap-2" aria-label="Filtre calendar">
        {Object.entries(calendarFilters).map(([key,title])=><Link className={secondary} key={key}
          aria-current={filter===key?"page":undefined} href={path+"?calendar="+key}>{title}</Link>)}
      </nav>
      <ul className="mt-3 divide-y divide-white/10">
        {dated.map(project => <li key={project.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <div><p>{project.title}</p><p className="text-sm text-zinc-400">{project.starts?when.format(new Date(project.starts)):calendarDay.format(new Date(project.event_day!))}{project.ends&&" – "+when.format(new Date(project.ends))} · {statuses[project.status as keyof typeof statuses]}</p></div>
          <Link className={secondary} href={path + "?id=" + project.id}>Deschide proiectul</Link>
        </li>)}
      </ul>
      {!dated.length && <p className="mt-3 text-sm text-zinc-400">Niciun eveniment cu dată pentru filtrul selectat.</p>}
    </section>}
    {filter==="finance"&&<section className={panel} id="solduri">
      <h2 className="text-xl font-medium">De încasat și de plătit</h2>
      <Link href={path} className={secondary+" mt-2"}>Înapoi la calendar</Link>
      <ul className="mt-3 divide-y divide-white/10">
        {projects.filter(project=>project.status!=="cancelled").map(project=>{
          const income=payments.filter(payment=>payment.project_id===project.id).reduce((sum,payment)=>sum+payment.amount,0);
          const due=Math.max(0,project.receivable-income);
          const team=assignments.filter(item=>item.project_id===project.id&&(item.cancellation_settled||!["cancelled","declined"].includes(item.status)));
          const remaining=team.reduce((sum,item)=>sum+Math.max(0,(item.fee??0)-
            (staff?.data?.cash??[]).filter(payment=>payment.assignment_id===item.id&&payment.kind==="payment")
              .reduce((paid,payment)=>paid+payment.amount,0)),0);
          const directDue=costs.filter(c=>c.project_id===project.id&&!c.mirror).reduce((sum,c)=>sum+Math.max(0,(c.actual??0)-c.paid),0);
          if (!due&&!remaining&&!directDue) return null;
          return <li key={project.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <Link className="underline" href={path+"?id="+project.id}>{project.title}</Link>
            <span>De încasat {formatMoney(due)} · Remunerații rămase {formatMoney(remaining)} · Alte plăți restante {formatMoney(directDue)}</span>
          </li>;
        })}
      </ul>
    </section>}
    {undated.length>0&&<section className={panel}>
      <h2 className="text-xl font-medium">Solicitări și evenimente fără dată</h2>
      <ul className="mt-2 divide-y divide-white/10">{undated.map(project=><li key={project.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
        <p>{project.title}{project.phone&&" · "+project.phone}</p><Link className={secondary} href={path+"?id="+project.id}>Deschide fișa</Link>
      </li>)}</ul>
    </section>}
    {!quote&&<details className={panel} id="eveniment" open={args.nou==="1"}>
      <summary className="cursor-pointer font-medium">Solicitare sau eveniment nou</summary>
      <QuickEvent />
    </details>}
    <details className={panel} open={Boolean(quote)}>
      <summary className="cursor-pointer font-medium">{quote ? "Transformă oferta acceptată în proiect" : "Proiect nou · opțiuni avansate"}</summary>
      <form action={saveProduction} className="mt-4 grid gap-3">
        <Target operation="project" />
        {quote ? <input type="hidden" name="quote" value={quote} /> : <div className={fields}>
          <TextField name="title" title="Denumire proiect" required max={250} />
          <TextField name="location" title="Locație" max={300} />
          <TextField name="revenue" title="Buget comercial către client (RON)" />
        </div>}
        <div className={fields}><TextField name="starts" title="Început (ora României)" type="datetime-local" required /><DurationFields name="duration" value={480} /></div>
        <Notes name="logistics" title="Logistică, personal tehnic și colaboratori" max={3000} />
        <button className={primary}>Salvează proiectul</button>
      </form>
    </details>
    {current && <section className={panel}>
      <h2 className="text-2xl font-semibold">{current.title}</h2>
      {current.quote_id && <Link className="underline" href={"/gestiune/oferte/" + current.quote_id}>Oferta acceptată</Link>}
      {!current.quote_id&&current.status!=="cancelled"&&<Link className={primary} href={"/gestiune/oferte/noua?eveniment="+current.id}>Ofertă din această fișă</Link>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Link className={secondary} href={"/gestiune/editorial/noutati?id=nou&eveniment="+current.id}>Pregătește o noutate</Link>
        <Link className={secondary} href={"/gestiune/editorial/portofoliu?id=nou&eveniment="+current.id}>Pregătește portofoliul</Link>
      </div>
      <QuickEvent key={current.id+":"+(current.starts??current.event_day??"")} id={current.id} initial={{
        title:current.title,phone:current.phone??"",location:current.location,notes:current.logistics,agreed:current.receivable>0?number(current.receivable):"",
        day:current.event_day??(current.starts?isoDay.format(new Date(current.starts)):""),
        time:current.starts?time.format(new Date(current.starts)):"",
      }} />
      {offerLines.length>0&&<details className="mt-4"><summary className="cursor-pointer">Echipamente și servicii din oferta acceptată</summary>
        <ul className="mt-2 divide-y divide-white/10">{offerLines.map(line=><li key={line.key} className="flex flex-wrap justify-between gap-2 py-2">
          <span>{line.title}</span><span>{lineQuantity.format(line.quantity/1000)} {line.unit}</span>
        </li>)}</ul>
      </details>}
      {["planned","confirmed"].includes(current.status)&&<details id="echipa" className="mt-4" open={args.echipa==="1"||undefined}>
        <summary className="cursor-pointer">Echipă și mașini</summary>
        {args.stare==="echipa-date"&&<p role="alert" className="my-2 text-brand">Alege o persoană, completează numele colaboratorului sau selectează vehiculul pentru operațiunea aleasă.</p>}
        {args.stare==="echipa-conflict"&&<p role="alert" className="my-2 text-brand">Persoana sau vehiculul are deja o repartizare sau este indisponibil(ă) în interval.</p>}
        {activeCrew.map(entry=><details key={entry.id} className="border-b border-white/10 py-3">
          <summary className="cursor-pointer">{people.find(person=>person.id===entry.person_id)?.name} · {entry.duty}</summary>
          <form action={saveEventResource} className={fields+" mt-3"}>
            <input type="hidden" name="project" value={current.id} /><input type="hidden" name="replace" value={entry.id} />
            <Label title="Înlocuitor"><select name="person" className={field} defaultValue=""><option value="">Alege persoana sau adaugă un colaborator</option>{peopleOptions}</select></Label>
            <TextField name="name" title="Nume colaborator nou" max={150} />
            <TextField name="phone" title="Telefon nou (opțional)" max={40} />
            <button className={primary} name="operation" value="assign">Înlocuiește</button>
            <button className={secondary} name="operation" value="remove">Retrage din eveniment</button>
          </form>
        </details>)}
        {(staff?.data?.vehiclesBooked??[]).filter(booking=>booking.project_id===current.id).map(booking=>
          <details key={booking.id} className="my-3">
            <summary className="cursor-pointer">{vehicles.find(vehicle=>vehicle.id===booking.vehicle_id)?.title} · {new Date(booking.starts).toLocaleString("ro-RO",{timeZone:"Europe/Bucharest"})}</summary>
            <form action={saveEventResource} className={fields}>
              <input type="hidden" name="project" value={current.id} />
              <input type="hidden" name="replace" value={booking.id} />
              <input type="hidden" name="original" value={booking.vehicle_id} />
              <Label title="Vehicul înlocuitor"><select name="vehicle" className={field} required defaultValue="">
                <option value="">Alege vehiculul</option>
                {vehicles.filter(v=>v.technical==="ready" && v.id!==booking.vehicle_id).map(v=><option key={v.id} value={v.id}>{v.title}</option>)}
              </select></Label>
              <button className={secondary} name="operation" value="replaceTrip">Înlocuiește vehiculul</button>
              <button className={secondary} name="operation" value="removeTrip" formNoValidate>Retrage din eveniment</button>
            </form>
          </details>)}
        {current.starts||current.event_day?<div className="mt-4 grid gap-3">
          <form action={saveEventResource} className={fields} key={activeCrew.map(entry=>entry.id).join(":")}>
            <input type="hidden" name="project" value={current.id} />
            <Label title="Persoană"><select name="person" className={field} defaultValue=""><option value="">Alege tehnicianul</option>{peopleOptions}</select></Label>
            <details><summary className="cursor-pointer">Adaugă un colaborator extern</summary>
              <TextField name="name" title="Nume" max={150} /><TextField name="phone" title="Telefon" max={40} />
            </details>
            <TextField name="fee" title="Remunerație (opțional)" />
            <button className={primary} name="operation" value="assign">Adaugă la echipă</button>
          </form>
          <form action={saveEventResource} className={fields}>
            <input type="hidden" name="project" value={current.id} />
            <Label title="Vehicul"><select name="vehicle" className={field} required defaultValue=""><option value="">Alege vehiculul</option>
              {vehicles.filter(vehicle=>vehicle.technical==="ready").map(vehicle=><option key={vehicle.id} value={vehicle.id}>{vehicle.title}</option>)}
            </select></Label>
            <Label title="Șofer (opțional)"><select name="person" className={field} defaultValue=""><option value="">Nespecificat</option>{peopleOptions}</select></Label>
            <button className={secondary} name="operation" value="trip">Alocă vehiculul</button>
          </form>
        </div>:<p className="mt-3 text-sm text-zinc-400">Poți stabili echipa și mașinile după ce afli data evenimentului.</p>}
      </details>}
      {["planned","confirmed"].includes(current.status)&&(current.event_day||current.starts)&&<details className="mt-4">
        <summary className="cursor-pointer">Rezervă echipament pentru ziua evenimentului</summary>
        <form action={reserveEventDay} className={fields+" mt-3"}>
          <input type="hidden" name="id" value={current.id} />
          <Label title="Echipament"><select name="item" className={field} required defaultValue=""><option value="">Alege echipamentul</option>
            {inventory.data.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}
          </select></Label>
          <TextField name="quantity" title="Cantitate" value="1" required />
          <button className={primary}>Rezervă ziua</button>
        </form>
      </details>}
      {window && <p className="my-3 text-sm text-zinc-300">Transport și activități logistice · {when.format(window.start)} – {when.format(window.end)}. Verifică intervalele rezervărilor înainte de alocare.</p>}
      {uncovered.length>0 && <p role="alert">{uncovered.length} rezervări proprii nu acoperă tot intervalul logistic. Verifică secțiunea Rezervări echipamente.</p>}
      <Link className={secondary+" my-2"} href={"/gestiune/echipe?project="+current.id}>Repartizează personalul și transportul</Link>
      {finance&&<section className="my-6">
        <h3 className="text-xl">Profitabilitate · costuri directe</h3>
        <p className="my-2 text-sm">Costurile includ remunerațiile confirmate și cheltuielile efectuate de echipă. La închidere se includ toate alocările neanulate și acceptate sau în așteptare. Plățile remunerațiilor afectează doar numerarul.</p>
        {finance.pending>0&&<p className="text-brand" role="alert">{finance.pending} poziții de verificat. Completează costurile efective, clasifică liniile istorice și verifică avansurile la alocări anulate.</p>}
        {finance.missingSuppliers.map(id=><p className="text-brand" key={id}>Lipsește costul pentru {suppliers.find(s=>s.id===id)?.name}. Adaugă o poziție cu furnizorul asociat.</p>)}
        {finance.mismatches.map((name,i)=><p key={i} className="text-brand">Verifică suma și sursa reconcilierii · {name}</p>)}
        <dl className="grid gap-3 sm:grid-cols-3">{[
          ["Venit estimat",finance.budget],["Costuri estimate",finance.estimated],["Profit estimat",finance.projected],
          ["Venit confirmat",finance.confirmed],["Costuri efective",finance.actual],["Profit realizat",finance.realized],
          ["Remunerații planificate",plannedFees],["Cheltuieli echipă",crewExpenses],["Plăți remunerații",crewPaid],
        ].map(([label, amount])=><div key={label} className="rounded-lg border border-white/10 p-3"><dt>{label}</dt><dd>{amount==null?"În așteptarea închiderii și reconcilierii":formatMoney(Number(amount))}</dd></div>)}</dl>
        <h3 className="mt-4 text-xl">Flux de numerar</h3>
        <p className="text-sm">Cheltuielile introduse de echipă sunt considerate plătite. La costurile directe introdu suma achitată cumulat, inclusiv avansurile.</p>
        <p>Încasări {formatMoney(received)} · Plăți {formatMoney(finance.outflow)} · Sold {formatMoney(finance.balance)} · De încasat {formatMoney(Math.max(0,current.receivable-received))}</p>
        <details className="my-4"><summary>Buget și remunerații</summary>
          <form action={saveProduction} className={fields}><Target operation="budget" id={current.id} />
            <TextField name="estimated" title="Venit estimat (RON)" required value={number(finance.budget)}/><button className={secondary}>Fixează bugetul</button></form>
          {crew.map(a=><form key={a.id} className={fields} action={saveProduction}>
            <Target operation="fee" id={current.id}/><input type="hidden" name="assignment" value={a.id}/>
            <TextField name="actual" title={(staff?.data?.people?.find(p=>p.id===a.person_id)?.name??a.duty)+" · "+crewStatus[a.status as keyof typeof crewStatus]+(["cancelled","declined"].includes(a.status)?" · compensație efectivă la anulare (RON)":" (RON)")} required value={number(!a.cancellation_settled&&["cancelled","declined"].includes(a.status)?null:a.fee??null)}/>
            <button className={secondary}>Salvează remunerația</button></form>)}
        </details>
      </section>}
      <form action={saveProduction} className="mb-5 grid gap-3">
        <Target operation="status" id={current.id} />
        <Label title="Stare"><select name="status" defaultValue={current.status} className={field}>{Object.entries(statuses).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></Label>
        <Notes name="logistics" title="Logistică și echipă" value={current.logistics} max={3000} />
        <button className={secondary}>Actualizează proiectul</button>
      </form>
      <details className="border-t border-white/10 py-3">
        <summary className="cursor-pointer font-medium">Costuri și subcontractări</summary>
        {[...planned, null].map(cost => <form key={cost?.id ?? "new"} action={saveProduction} className={fields + " mt-4"}>
          <Target operation="cost" id={current.id} />
          {cost && <input type="hidden" name="cost" value={cost.id} />}
          <TextField name="label" title="Poziție de cost" value={cost?.label} required max={250} />
          <TextField name="reference" title="Referință unică (factură / bon și poziție)" value={cost?.reference??""} max={150} required />
          <Label title="Categorie"><select className={field} name="category" required defaultValue={cost?.category??""}><option value="">Alege categoria</option>{Object.entries(categories).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></Label>
          {cost&&<Label title="Reconciliere · pozițiile deja incluse nu se adună din nou"><select name="mirror" className={field} defaultValue={cost.mirror??""}>
            <option value="">Cost distinct</option>
            {crew.map(a=><option key={a.id} value={a.id}>Deja în remunerații · {staff?.data?.people?.find(p=>p.id===a.person_id)?.name} · {formatMoney(a.fee??0)}</option>)}
            {crewCash.filter(c=>c.kind==="expense").map(c=><option key={c.id} value={c.id}>Deja în cheltuieli · {c.label} · {formatMoney(c.amount)}</option>)}
          </select></Label>}
          <TextField name="paid" title="Plătit cumulat (RON)" value={number(cost?.paid??0)} />
          {supplierOptions(cost?.supplier_id)}
          <TextField name="estimated" title="Cost estimat (RON, opțional)" value={cost ? number(cost.estimated) : ""} />
          <TextField name="actual" title="Cost real (RON)" value={number(cost?.actual ?? null)} />
          <button className={secondary}>{cost ? "Actualizează costul" : "Adaugă cost"}</button>
        </form>)}
      </details>
      <details className="border-t border-white/10 py-3">
        <summary className="cursor-pointer font-medium">Avansuri și încasări</summary>
        <ul className="my-3">{paid.map(payment => <li key={payment.id}>{payment.label} · {formatMoney(payment.amount)}</li>)}</ul>
        <form action={saveProduction} className={fields}>
          <Target operation="payment" id={current.id} />
          <TextField name="label" title="Referință plată" required max={150} />
          <TextField name="amount" title="Sumă încasată (RON)" required />
          <button className={secondary}>Înregistrează încasarea</button>
        </form>
      </details>
      <details className="border-t border-white/10 py-3">
        <summary className="cursor-pointer font-medium">Program tehnic și logistică</summary>
        <ul className="my-3">{schedule.filter(entry => entry.project_id === current.id).map(entry => <li key={entry.id}>
          {scheduleKinds[entry.kind as keyof typeof scheduleKinds]} · {entry.label} · {when.format(new Date(entry.starts))}
          {" · "}{formatDuration((Date.parse(entry.ends) - Date.parse(entry.starts)) / 60000)}
        </li>)}</ul>
        <form action={saveProduction} className={fields}>
          <Target operation="schedule" id={current.id} />
          <Label title="Activitate"><select className={field} name="kind">{Object.entries(scheduleKinds).map(([key,label]) =>
            <option key={key} value={key}>{label}</option>)}</select></Label>
          <TextField name="label" title="Detalii activitate" max={250} required />
          <TextField name="starts" title="Început (ora României)" type="datetime-local" required />
          <DurationFields name="duration" value={60} />
          {supplierOptions()}
          <button className={secondary}>Adaugă activitate</button>
        </form>
      </details>
      <details className="border-t border-white/10 py-3">
        <summary className="cursor-pointer font-medium">Rezervări echipamente</summary>
        <Link className={secondary+" my-2"} href={"/gestiune/logistica?project="+current.id}>Rezervă un grup sau un container</Link>
        {booked.map(entry => <form key={entry.id} action={saveProduction} className="my-2 flex flex-wrap items-center gap-2">
          <Target operation="release" id={current.id} /><input type="hidden" name="reservation" value={entry.id} />
          <span>{inventory.data?.find(item => item.id === entry.inventory_id)?.title} · {entry.quantity} · {when.format(new Date(entry.starts))} · {formatDuration((Date.parse(entry.ends)-Date.parse(entry.starts))/60000)}
            {entry.supplier_id && " · " + suppliers.find(supplier => supplier.id === entry.supplier_id)?.name}{uncovered.includes(entry) && " · Verifică intervalul logistic"}</span>
          <button className={secondary}>Eliberează</button>
        </form>)}
        <form action={saveProduction} className={fields + " mt-4"}>
          <Target operation="reserve" id={current.id} />
          <Label title="Echipament"><select name="item" className={field} required>
            <option value="">Alege echipamentul</option>{inventory.data.map(item => <option key={item.id} value={item.id}>#{item.inventory_number} · {item.title} · stoc {item.stock_quantity}</option>)}
          </select></Label>
          <TextField name="quantity" title="Cantitate" required />
          {supplierOptions()}
          <TextField name="starts" title="Început (ora României)" type="datetime-local" value={from?localMinute(from):undefined} required />
          <DurationFields name="duration" title="Durata rezervării" value={from&&until?Math.ceil((until-from)/60000):60} />
          <button className={secondary}>Rezervă echipamentul</button>
        </form>
      </details>
    </section>}
    <section className={panel}>
      <h2 id="furnizori" className="scroll-mt-28 text-xl font-medium">Furnizori și subcontractori</h2>
      {[...suppliers,null].map(supplier => <details className="mt-3 border-t border-white/10 pt-3" key={supplier?.id ?? "new"}>
        <summary className="cursor-pointer">{supplier?.name ?? "Adaugă furnizor"}</summary>
        <form action={saveProduction} className={fields + " mt-3"}>
          <Target operation="supplier" id={supplier?.id} />
          <TextField name="name" title="Denumire" value={supplier?.name} required max={200} />
          <Notes name="contact" title="Date de contact" value={supplier?.contact} max={1200} />
          <Notes name="specialties" title="Servicii, condiții și tarife furnizor" value={supplier?.specialties} max={2000} />
          <button className={secondary}>Salvează furnizorul</button>
        </form>
      </details>)}
    </section>
  </main>;
}
