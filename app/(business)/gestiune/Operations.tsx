import { nova } from "@/lib/business/nova";
import Link from "next/link";
import type { requireBusinessAdmin } from "@/lib/business/server";
import { projectFinance } from "@/lib/business/finance";
import { formatMoney } from "@/lib/business/money";
import { backupReview, rental } from "@/lib/business/operations";
import { panel, primary, secondary } from "./ui";

const events="/gestiune/productie", quotes="/gestiune/oferte", units="/gestiune/unitati";
const shortcuts=[
  ["Eveniment nou",events+"?nou=1#eveniment"],["Ofertă nouă",quotes+"/noua"],["Scanare QR",units+"#scanare"],
  ["Calendar",events+"?calendar=all"],["Client nou","/gestiune?sectiune=clienti"],["Echipament nou","/gestiune/logistica#adauga"],
  ["Documente","/gestiune/documente-logistice"],["Inventar","/gestiune?sectiune=inventar"],
];
const date = new Intl.DateTimeFormat("ro-RO",{timeZone:"Europe/Bucharest",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
const day = new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Bucharest"});
const actions:Record<string,string>={activate_rate:"Tarif activat",draft_rate:"Tarif propus",issue:"Ofertă emisă",sync:"Inventar sincronizat",accepted:"Ofertă acceptată",sent:"Ofertă trimisă",insert:"Adăugare",update:"Modificare",delete:"Ștergere"};
const entities:Record<string,string>={business_clients:"Clienți",business_company:"Societate",business_services:"Servicii",quote:"Oferte",inventory:"Inventar",rate:"Tarife"};

export default async function Operations({db}:{db:Awaited<ReturnType<typeof requireBusinessAdmin>>}) {
  const [prod,staff,roster,catalog,services,rates,offers,audit,company]=await Promise.all([
    db.rpc("business_production",{p_operation:"list",p_data:{}}),
    db.rpc("business_staff",{p_operation:"list",p_data:{}}),
    db.rpc("business_units",{p_operation:"list",p_data:{}}),
    db.from("business_inventory").select("*").eq("archived",false),
    db.from("business_services").select("id").eq("archived",false),
    db.from("business_rates").select("service_id,inventory_id").eq("status","active"),
    db.from("business_quotes").select("id,status,event_name").order("created_at",{ascending:false}),
    db.from("business_audit").select("occurred_at,action,entity").order("occurred_at",{ascending:false}).limit(5),
    db.from("business_company").select("name,tax_id,vat_registered").maybeSingle(),
  ]);
  if (!prod.data || !staff.data || !roster.data || !catalog.data || !services.data || !offers.data || !rates.data)
    return <p role="alert">Unii indicatori nu au putut fi încărcați. Reîncarcă panoul sau deschide modulele de mai jos.</p>;
  const now=Date.parse(roster.data.asOf ?? new Date().toISOString());
  const {projects,costs,payments,reservations,schedule}=prod.data;
  const planned=projects.filter(p=>!["completed","cancelled"].includes(p.status));
  const ongoing=planned.filter(p=>p.starts && p.ends && Date.parse(p.starts)<=now && Date.parse(p.ends)>now);
  const today=planned.filter(p=>p.starts && !p.ends && Date.parse(p.starts)<=now && day.format(Date.parse(p.starts))===day.format(now));
  const upcoming=planned.filter(p=>p.starts ? Date.parse(p.starts)>now : p.event_day && p.event_day>=day.format(now))
    .sort((a,b)=>(a.starts??a.event_day??"").localeCompare(b.starts??b.event_day??""));
  const incomplete=planned.filter(p=>!p.location?.trim() || !p.starts);
  const pending=offers.data.filter(q=>["issued","sent"].includes(q.status));
  const accepted=offers.data.filter(q=>q.status==="accepted");
  const rated=new Set(rates.data.map(r=>r.inventory_id??r.service_id));
  const missing=catalog.data.filter(item=>rental(item)&&!rated.has(item.id));
  const noService=services.data.filter(item=>!rated.has(item.id));
  const physical=roster.data.units??[];
  const counts=new Map<string,number>();
  for (const u of physical) if(!u.additional) counts.set(u.inventory_id,(counts.get(u.inventory_id)??0)+1);
  const gaps=catalog.data.flatMap(m=>{
    if(!m.asset_register) return [];
    const qty=Number(m.catalog_quantity??m.stock_quantity);
    const count=counts.get(m.id)??0;
    const gap=m.stock_unit==="piece"?Math.max(0,Math.floor(qty)-count):null;
    return gap || (gap===null && !count && qty>0) ? [{gap,model:m}] : [];
  });
  const qr=gaps.reduce((n,g)=>n+(g.model.asset_qr && g.gap ? g.gap : 0),0);
  const holds=physical.filter(u=>["maintenance","fault"].includes(u.technical));
  const {assignments=[],cash=[]}=staff.data;
  const finance=projects.filter(p=>p.status==="confirmed"||p.status==="completed").map(p=>{
    const crew=assignments.filter(a=>a.project_id===p.id);
    const received=payments.reduce((sum,row)=>sum+(row.project_id===p.id?row.amount:0),0);
    const suppliers=[...reservations,...schedule].flatMap(row=>row.project_id===p.id && row.supplier_id?[row.supplier_id]:[]);
    return {...projectFinance(p,costs.filter(c=>c.project_id===p.id),crew,cash.filter(c=>crew.some(a=>a.id===c.assignment_id)),received,suppliers),
      due:Math.max(0,p.receivable-received),closed:p.status==="completed"};
  });
  const sum=(key:"confirmed"|"actual"|"realized"|"due")=>formatMoney(finance.reduce((s,f)=>s+(f[key]??0),0));
  const cards=[
    ["În desfășurare",ongoing.length,events],["Evenimente viitoare",upcoming.length,events+"?calendar=all"],
    ["Oferte în așteptare",pending.length,quotes],["Oferte acceptate",accepted.length,quotes],
  ] as const;
  const attention=[
    ["Modele fără tarif activ",missing.length,"/gestiune?sectiune=tarife"],["Servicii fără tarif activ",noService.length,"/gestiune?sectiune=tarife"],
    ["Modele de inventariat",gaps.length,gaps.length===1 && gaps[0].model.inventory_number===nova.model?"/gestiune/loturi-led":"/gestiune?sectiune=inventar"],
    ["Bucăți fără identificator QR",qr,"/gestiune/etichete"],["Evenimente incomplete",incomplete.length,incomplete.length?events+"?id="+incomplete[0].id:events],
    ["Oferte de urmărit",pending.length,quotes],["Unități indisponibile",holds.length,units],
    ["Configurarea companiei",Number(!company.data?.name||!company.data.tax_id||company.data.vat_registered==null),"/gestiune?sectiune=societate"],
    ["Verifică ultima copie de siguranță",Number(backupReview().review),"/gestiune?sectiune=securitate"],
  ] as const;
  return <>
    <div className="flex flex-wrap gap-2">{shortcuts.map(([title,url],i)=><Link key={url} className={i===0?primary:secondary} href={url}>{title}</Link>)}</div>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{cards.map(([label,count,url])=>
      <Link key={label} href={url} className="rounded-2xl border border-white/15 bg-black/70 p-4 text-sm text-zinc-300 hover:border-brand">
        <strong className="mb-1 block text-3xl font-semibold tabular-nums text-brand">{count}</strong>{label}
      </Link>)}</div>
    <div className="grid items-start gap-4 md:grid-cols-2">
      <section className={panel}>
        <h2 className="text-xl font-semibold">Necesită atenție</h2>
        <div className="mt-3 divide-y divide-white/10">
          {attention.filter(([,count])=>count>0).map(([label,count,url])=><Link className="flex justify-between gap-3 py-3 text-sm hover:text-brand" key={label} href={url}>{label}<strong className="text-brand">{count} →</strong></Link>)}
          {!attention.some(([,n])=>n>0)&&<p>Nu sunt acțiuni restante.</p>}
        </div>
        <Link className="block pt-3 text-sm text-zinc-300" href="/gestiune?sectiune=integrari">Verifică livrarea SMTP și integrările →</Link>
      </section>
      <section className={panel}>
        <h2 className="text-xl font-semibold"><Link href={events}>Calendar</Link></h2>
        {[...ongoing,...today,...upcoming].slice(0,5).map(p=><Link key={p.id} href={events+"?id="+p.id} className="mt-3 block text-sm hover:text-brand">
          <span className="mr-3 text-brand">{ongoing.includes(p)?"În curs":p.starts?date.format(Date.parse(p.starts)):p.event_day}</span>{p.title}</Link>)}
        {!ongoing.length&&!today.length&&!upcoming.length&&<p className="mt-3 text-sm text-zinc-400">Nu sunt evenimente programate.</p>}
        <h3 className="mb-2 mt-5 border-t border-white/10 pt-4 font-medium"><Link href={units}>Disponibilitate · {physical.length} unități în registru</Link></h3>
        <p className="text-sm text-zinc-300">Defecte {holds.filter(u=>u.technical==="fault"&&!u.hold_reason).length} · Service {holds.filter(u=>u.technical==="maintenance"&&!u.hold_reason).length} · Piese în așteptare {holds.filter(u=>u.hold_reason==="part").length} · Împrumutate {holds.filter(u=>u.hold_reason==="loan").length} · Pierdute {holds.filter(u=>u.hold_reason==="lost").length}</p>
        {holds.slice(0,4).map(u=><Link key={u.id} href={units+"?id="+u.id} className="mt-2 block text-sm text-brand">{u.unit_number} · {u.title}</Link>)}
      </section>
      {finance.length>0&&<section className={panel}>
        <h2 className="text-xl font-semibold"><Link href={events+"?calendar=finance#solduri"}>Finanțe · confirmate și finalizate</Link></h2>
        <p className="mt-3 text-brand">De încasat {sum("due")}</p>
        <p>Venituri confirmate {sum("confirmed")}</p><p>Costuri înregistrate {sum("actual")}</p>
        {finance.some(f=>f.closed)&&<p>Profit la închidere {finance.some(f=>f.closed&&f.realized===null)?"· costuri incomplete":sum("realized")}</p>}
      </section>}
      {!!audit.data?.length&&<section className={panel}>
        <h2 className="mb-3 text-xl font-semibold">Activitate recentă</h2>
        {audit.data.map((a,i)=><p key={i} className="py-1 text-sm"><span className="text-zinc-400">{date.format(Date.parse(a.occurred_at))}</span> · {actions[a.action.toLowerCase()]??a.action} · {entities[a.entity]??a.entity}</p>)}
      </section>}
    </div>
  </>;
}
