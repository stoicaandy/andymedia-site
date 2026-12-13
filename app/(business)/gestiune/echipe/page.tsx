import {administer} from "../cont/actions";
import Link from "next/link";
import { requireBusinessAdmin } from "@/lib/business/server";
import { crewStatus, staffCalendarDate } from "@/lib/business/staff";
import { formatMoney } from "@/lib/business/money";
import { Check, DurationFields, field, fields, Label, Notes, Notice, panel, primary, secondary, TextField } from "../ui";
import { saveCustody, saveStaff } from "./actions";
import Subscriptions from "./Subscriptions";

export const dynamic="force-dynamic";
const fleetFields={vin:"VIN",owner:"Proprietar",year:"An",purchaseDate:"Data achiziției",purchaseCost:"Cost achiziție (RON)",odometer:"Kilometraj",
  capacity:"Capacitate de transport",payload:"Sarcină utilă",dimensions:"Dimensiuni spațiu de încărcare",rca:"RCA până la",casco:"CASCO până la",
  itp:"ITP până la",rovinieta:"Rovinietă până la",service:"Următoarea revizie",repairs:"Reparații",tyres:"Anvelope și consumabile",
  fuel:"Consum și cost combustibil",maintenanceCost:"Costuri de întreținere"};
const dates=["purchaseDate","rca","casco","itp","rovinieta","service"];
const money=(value:number|null|undefined)=>value==null?"—":formatMoney(value);

export default async function TeamPage({searchParams}:{searchParams:Promise<{project?:string;stare?:string;custodie?:string}>}) {
  const db=await requireBusinessAdmin();
  const args=await searchParams;
  const [roster,production,custody,stock]=await Promise.all([
    db.rpc("business_staff",{p_operation:"list",p_data:{}}),
    db.rpc("business_production",{p_operation:"list",p_data:{}}),
    db.rpc("business_custody",{p_operation:"list",p_data:{}}),
    db.rpc("business_units",{p_operation:"list",p_data:{}}),
  ]);
  if (roster.error||production.error) throw Error("Gestiunea echipei nu este disponibilă.");
  const {people=[],vehicles=[],assignments=[],vehiclesBooked=[],cash=[],absences=[],feeds=[],today}=roster.data??{};
  const records = custody.data ?? [];
  const active = records.filter(row => !row.returned_at);
  const held = new Set(active.map(row => row.unit ?? row.vehicle));
  const assets = [
    ...vehicles.map(v => ({id:v.id, kind:"vehicle", title:[v.plate,v.title].filter(Boolean).join(" · "), ready:v.technical==="ready"})),
    ...(stock.data?.units ?? []).map(u => ({id:u.id, kind:"unit", title:u.unit_number+" · "+u.title, ready:u.technical==="ready"})),
  ];
  const names = new Map(assets.map(asset => [asset.id,asset.title]));
  const crew = new Map(people.map(person => [person.id,person.name]));
  const timestamp = new Intl.DateTimeFormat("ro-RO",{dateStyle:"short",timeStyle:"short",timeZone:"Europe/Bucharest"});
  const custodyRow = (row: typeof records[number]) => <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 py-3">
    <div><strong>{names.get(row.unit ?? row.vehicle!) ?? row.unit ?? row.vehicle}</strong> · {crew.get(row.person) ?? row.person}
      <p className="text-sm text-zinc-400">Predat {timestamp.format(new Date(row.issued_at))}
        {row.returned_at && " · Returnat "+timestamp.format(new Date(row.returned_at))}</p>
    </div>
    {!row.returned_at && <form action={saveCustody}>
      <button className={secondary} name="resource" value={"return:"+row.id}>Înregistrează returnarea</button>
    </form>}
  </li>;
  const dayMs = 86_400_000;
  const referenceDate = Date.parse(today ?? "");
  const vehicleAlerts = vehicles.filter(vehicle=>vehicle.technical!=="inactive").flatMap(vehicle=>
    (["rca","casco","itp","rovinieta","service"] as const).flatMap(key=>{
      const expiry = vehicle.details[key];
      const days = Math.round((Date.parse(expiry) - referenceDate) / dayMs);
      return /^\d{4}-\d{2}-\d{2}$/.test(expiry) && days<=30 ? [{vehicle,key,expiry,days}] : [];
    })).sort((a,b)=>a.days-b.days);
  const projects=production.data?.projects??[];
  const projectOptions=<Label title="Proiect"><select name="project" className={field} required defaultValue={args.project??""}>
    <option value="">Alege proiectul</option>{projects.filter(project=>["planned","confirmed"].includes(project.status)).map(project=>
      <option key={project.id} value={project.id}>{project.title}</option>)}</select></Label>;
  const peopleOptions=(optional=false)=><Label title={optional?"Șofer":"Persoană"}><select name="person" className={field} defaultValue="" required={!optional}>
    <option value="">{optional?"Nespecificat":"Alege persoana"}</option>{people.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}
  </select></Label>;
  const vehiclesOptions=(optional=false)=><Label title="Vehicul"><select name="vehicle" className={field} defaultValue="" required={!optional}>
    <option value="">{optional?"Fără vehicul":"Alege vehiculul"}</option>{vehicles.filter(v=>v.technical==="ready").map(vehicle=><option key={vehicle.id} value={vehicle.id}>{vehicle.title}</option>)}
  </select></Label>;
  const period=<><TextField name="starts" title="Început (ora României, opțional pentru proiect)" type="datetime-local" /><DurationFields name="duration" /></>;
  return <main className="grid gap-5 p-4 sm:p-8">
    <h1 className="text-3xl font-semibold">Personal, echipe și transport</h1>
    {vehicleAlerts.length>0&&<section className={panel}>
      <h2 className="text-xl font-semibold">Termene vehicule</h2>
      <ul className="mt-3 grid gap-2">
        {vehicleAlerts.map(({vehicle,key,expiry,days})=><li key={vehicle.id+key}>
          <strong>{vehicle.title}</strong> · {fleetFields[key]} · {expiry} · {days<0?"Termen depășit":days===0?"Astăzi":`În ${days} zile`}
        </li>)}
      </ul>
    </section>}
    <div id="custodie" className="scroll-mt-24"><Notice state={args.stare} /></div>
    <details className={panel} open={args.custodie==="1"}>
      <summary className="cursor-pointer text-xl font-semibold">Bunuri în custodie · {custody.error ? "—" : active.length}</summary>
      {custody.error || stock.error ? <p>Registrul de predări este indisponibil.</p> : <>
        <p className="my-3 text-sm text-zinc-300">Predarea indică persoana responsabilă. Rezervările pentru evenimente se gestionează separat.</p>
        <form action={saveCustody} className={fields}>
          <Label title="Bun disponibil pentru predare"><select required className={field} name="resource" defaultValue="">
            <option value="">Alege unitatea sau vehiculul</option>
            {assets.filter(a=>a.ready&&!held.has(a.id)).map(a=><option key={a.id} value={a.kind+":"+a.id}>{a.title}</option>)}
          </select></Label>
          <Label title="Persoană responsabilă"><select required className={field} name="person" defaultValue="">
            <option value="">Alege persoana</option>
            {people.filter(p=>p.access!=="suspended").map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
          </select></Label>
          <button className={primary}>Înregistrează predarea</button>
        </form>
        <ul>{active.map(custodyRow)}</ul>
        <details className="mt-4"><summary className="cursor-pointer">Istoric returnări · {records.length-active.length}</summary>
          <ul>{records.filter(row=>row.returned_at).map(custodyRow)}</ul>
        </details>
      </>}
    </details>
    {args.stare==="duplicat"&&<p role="alert">Referința este deja înregistrată în proiect. Verifică documentul și poziția.</p>}
    {args.stare==="configurare"&&<p role="alert">Serviciul de invitații Supabase Auth nu este configurat pentru acest mediu.</p>}
    {args.stare==="trimis"&&<p role="status">Mesaj solicitat. Persoana introduce codul pe pagina de autentificare.</p>}
    {args.stare==="livrare"&&<p role="alert">Livrarea nu a fost confirmată. Verifică adresa și reia sau anulează invitația.</p>}
    <section className={panel}>
      <h2 className="text-xl font-semibold">Repartizări și program</h2>
      <form action={saveStaff} className={fields+" mt-4"}>
        <input type="hidden" name="operation" value="assign" />
        {projectOptions}{peopleOptions()}{vehiclesOptions(true)}
        <TextField name="duty" title="Responsabilitate" required max={150} />
        <Label title="Stare"><select name="status" className={field} defaultValue="pending">{Object.entries(crewStatus).map(([key,title])=>
          <option value={key} key={key}>{title}</option>)}</select></Label>
        <TextField name="fee" title="Remunerație totală convenită (RON)" />
        {period}<Notes name="instructions" title="Instrucțiuni tehnice" max={4000} />
        <button className={primary}>Repartizează persoana</button>
      </form>
      {assignments.map(entry=>{
        const project=projects.find(item=>item.id===entry.project_id);
        const person=people.find(item=>item.id===entry.person_id);
        const paid=cash.filter(item=>item.assignment_id===entry.id&&item.kind==="payment").reduce((sum,item)=>sum+item.amount,0);
        const expenses=cash.filter(item=>item.assignment_id===entry.id&&item.kind==="expense").reduce((sum,item)=>sum+item.amount,0);
        return <details key={entry.id} className="mt-4 border-t border-white/10 py-3">
          <summary className="cursor-pointer">{project?.title} · {person?.name} · {entry.duty} · {crewStatus[entry.status as keyof typeof crewStatus]}</summary>
          <p className="mt-2 text-sm text-zinc-300">{staffCalendarDate.format(new Date(entry.starts))} – {staffCalendarDate.format(new Date(entry.ends))} · {project?.location}</p>
          <p className="mt-2 text-sm">Convenit {money(entry.fee)} · Achitat {money(paid)} · Rest {money(entry.fee==null?null:Math.max(entry.fee-paid,0))} · Cheltuieli {money(expenses)}</p>
          <form action={saveStaff} className={fields+" mt-4"}>
            <input type="hidden" name="operation" value="respond" /><input name="id" type="hidden" value={entry.id} />
            <Label title="Stare nouă"><select name="status" className={field} defaultValue={entry.status}>{Object.entries(crewStatus).map(([key,title])=>
              <option value={key} key={key}>{title}</option>)}</select></Label><button className={secondary}>Actualizează starea</button>
          </form>
          <form action={saveStaff} className={fields+" mt-3"}>
            <input type="hidden" name="operation" value="cash" /><input name="id" type="hidden" value={entry.id} />
            <Label title="Operațiune financiară"><select name="kind" className={field}><option value="payment">Plată sau avans</option><option value="expense">Cheltuială</option></select></Label>
            <TextField name="label" title="Referință unică în proiect (document și poziție)" required max={150} /><TextField name="amount" title="Sumă (RON)" required />
            <button className={secondary}>Înregistrează</button>
          </form>
        </details>;
      })}
      <details className="mt-4"><summary className="cursor-pointer">Indisponibilități</summary>
        <ul className="my-3">{absences.map(item=><li key={item.id}>{people.find(person=>person.id===item.person_id)?.name} · {staffCalendarDate.format(new Date(item.starts))} – {staffCalendarDate.format(new Date(item.ends))}</li>)}</ul>
        <form action={saveStaff} className={fields}>
          <input type="hidden" name="operation" value="absence" />{peopleOptions()}{period}<button className={secondary}>Adaugă indisponibilitate</button>
        </form>
      </details>
    </section>
    <section className={panel}><h2 className="text-xl font-semibold">Parc auto</h2>
      <form action={saveStaff} className={fields+" mt-4"}>
        <input type="hidden" name="operation" value="trip" />{projectOptions}{vehiclesOptions()}{peopleOptions(true)}{period}
        <button className={primary}>Rezervă vehiculul</button>
      </form>
      <ul className="my-3">{vehiclesBooked.map(item=><li key={item.id} className="border-b border-white/10 py-2">
        {vehicles.find(vehicle=>vehicle.id===item.vehicle_id)?.title} · {projects.find(project=>project.id===item.project_id)?.title} · {staffCalendarDate.format(new Date(item.starts))}
        {item.driver_id&&" · "+people.find(person=>person.id===item.driver_id)?.name}
      </li>)}</ul>
      {[...vehicles,null].map(vehicle=><details key={vehicle?.id??"new"} className="border-t border-white/10 py-3">
        <summary className="cursor-pointer">{vehicle?vehicle.title+(vehicle.plate?" · "+vehicle.plate:""):"Adaugă vehicul"}</summary>
        <form action={saveStaff} className={fields+" mt-4"}>
          <input type="hidden" name="operation" value="vehicle" />{vehicle&&<input name="id" type="hidden" value={vehicle.id} />}
          <TextField name="title" title="Marcă și model" value={vehicle?.title} required max={150} />
          <TextField name="plate" title="Număr de înmatriculare" value={vehicle?.plate} max={30} />
          <Label title="Stare tehnică"><select name="technical" className={field} defaultValue={vehicle?.technical??"ready"}>
            <option value="ready">Disponibil</option><option value="repair">În service</option><option value="inactive">Inactiv</option></select></Label>
          {Object.entries(fleetFields).map(([key,title])=><TextField key={key} name={key} title={title} type={dates.includes(key)?"date":"text"}
            max={250} value={vehicle?.details[key]} />)}
          <Notes name="notes" title="Observații" value={vehicle?.details.notes} />
          <button className={secondary}>Salvează vehiculul</button>
        </form>
      </details>)}
    </section>
    <section id="personal" className={panel+" scroll-mt-28"}><h2 className="text-xl font-semibold">Colaboratori</h2>
      {[...people,null].map(person=><details key={person?.id??"new"} className="mt-3 border-t border-white/10 py-3">
        <summary className="cursor-pointer">{person?.name??"Adaugă persoană"}</summary>
        <form action={saveStaff} className={fields+" mt-4"}>
          <input type="hidden" name="operation" value="person" />{person&&<input name="id" type="hidden" value={person.id} />}
          <TextField name="name" title="Nume" value={person?.name} required max={150} /><TextField name="contact" title="Contact privat" value={person?.contact} />
          <TextField name="specialties" title="Specializări, separate prin virgulă" value={person?.specialties.join(", ")} />
          <input type="hidden" name="account" value={person?.account??""}/>
          <Label title="Acces"><select name="access" className={field} defaultValue={person?.access??"inactive"}>
            <option value="inactive">Inactiv</option><option value="active">Activ</option><option value="suspended">Suspendat</option></select></Label>
          <Check name="ownFinances" title="Acces la propria situație financiară" checked={person?.own_finances} />
          <Label title="Rol operațional"><select className={field} name="role" defaultValue={person?.logistics?"logistics":"technician"}><option value="technician">Tehnician · program personal</option><option value="logistics">Tehnician logistică · program și QR pe proiectele confirmate</option></select></Label>
          <Notes name="notes" title="Observații private" value={person?.notes} max={2500} />
          <button className={secondary}>Salvează persoana</button>
        </form>
        {person&&<form action={administer} className={fields+" my-4"}>
          <input type="hidden" name="person" value={person.id}/>
          {person.access!=="active"?<p>Activează accesul și salvează persoana pentru a administra contul.</p>:person.account?
            <button name="operation" value="recover" className={secondary}>Trimite cod pentru recuperarea parolei</button>:<>
            <TextField name="email" type="email" title="E-mail personal pentru invitație" value={person.pending_email} required max={254}/>
            <button name="operation" value="invite" className={secondary}>{person.pending_email?"Retrimite invitația":"Invită în ANDYmedia PRO"}</button></>}
          {person.pending_email&&<button formNoValidate name="operation" value="cancel" className={secondary}>Anulează invitația</button>}
        </form>}
      </details>)}
    </section>
    <section id="calendar" className={panel+" scroll-mt-28"}><h2 className="mb-4 text-xl font-semibold">Abonamente calendar</h2>
      <Subscriptions people={people} />
      {feeds.map(feed=><form action={saveStaff} className="mt-2 flex items-center gap-3" key={feed.id}>
        <input type="hidden" name="operation" value="revoke" /><input type="hidden" name="id" value={feed.id} />
        <span>{feed.person_id?people.find(person=>person.id===feed.person_id)?.name:feed.scope==="all"?"Calendar general":"Proiecte confirmate"}</span>
        <button className={secondary}>Revocă</button>
      </form>)}
    </section>
    {args.project&&<Link className={secondary} href={"/gestiune/productie?id="+encodeURIComponent(args.project)}>Înapoi la proiect</Link>}
  </main>;
}
