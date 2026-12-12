import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { businessClient } from "@/lib/business/server";
import { crewNotices, crewStatus, staffCalendarDate } from "@/lib/business/staff";
import { formatMoney } from "@/lib/business/money";
import { Brand, DurationFields, fields, Notes, Notice, panel, primary, secondary, TextField } from "../ui";
import { unitUuid } from "@/lib/business/units";
import UnitScanner from "../unitati/UnitScanner";
import { confirmTechnicalMovement } from "./actions";
import { saveStaff } from "../echipe/actions";
import Subscriptions from "../echipe/Subscriptions";

export const dynamic="force-dynamic";
export default async function MySchedule({searchParams}:{searchParams:Promise<{stare?:string;qr?:string}>}) {
  const db=await businessClient();
  if (!db) redirect("/gestiune/autentificare");
  const result=await db.rpc("business_staff",{p_operation:"mine",p_data:{}});
  if (result.error||!result.data?.personId) redirect("/gestiune/autentificare?stare=acces");
  const {personId,assignments=[],feeds=[],notices=[]}=result.data;
  const args=await searchParams;
  const qr=args.qr&&unitUuid.test(args.qr)?args.qr:"";
  const scan=qr?await db.rpc("business_staff",{p_operation:"scan",p_data:{id:qr}}):null;
  const items=scan?.data?.scans??[];
  const photos=items.some(item=>item.container)
    ? (await db.rpc("business_logistics",{p_operation:"lookup",p_data:{id:qr}})).data?.photos??[] : [];
  return <main className="mx-auto grid max-w-3xl gap-5 p-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] sm:p-8">
    <div className="flex flex-wrap items-center justify-between gap-3"><Brand /><Link className={secondary} href="/gestiune/cont">Contul meu</Link>
      <form action="/gestiune/deconectare" method="post"><button className={secondary}>Deconectare</button></form></div>
    <h1 className="text-3xl font-semibold">Programul meu</h1>
    <Notice state={args.stare} />
    {notices.length>0&&<section className={panel}>
      <h2 className="text-xl font-semibold">Notificări</h2>
      <ul className="mt-3 grid gap-2">
        {notices.map(notice=><li key={notice.id}>{crewNotices[notice.kind]} · {notice.title}
          <span className="block text-sm text-zinc-400">{staffCalendarDate.format(new Date(notice.created_at))}</span></li>)}
      </ul>
    </section>}
    <section className={panel}>
      <UnitScanner />
      {qr&&!items.length&&<p className="mt-3 text-brand">Codul nu este autorizat pentru proiectele tale.</p>}
      <div className="flex gap-3 overflow-x-auto">{photos.map((photo,index)=><Image key={photo}
        src={"/gestiune/logistica/foto?id="+qr+"&v="+photo} alt={"Container · imaginea "+(index+1)}
        width={320} height={240} className="rounded-lg object-contain" unoptimized />)}</div>
      {items.map(item=><form action={confirmTechnicalMovement} className="mt-4 grid gap-3 border-t border-white/10 pt-3" key={item.project_id}>
        <input type="hidden" name="id" value={qr} /><input type="hidden" name="project" value={item.project_id} />
        <p>{item.code} · {item.label} · {item.project}</p>
        {!item.container&&<Notes name="detail" title="Observație tehnică" max={2500} />}
        <div className="flex flex-wrap gap-2"><button className={primary} name="operation" value="loaded">Confirmă încărcarea</button>
          <button className={secondary} name="operation" value="returned">Confirmă returnarea</button>
          {!item.container&&<button className={secondary} name="operation" value="fault">Raportează defecțiunea</button>}</div>
      </form>)}
    </section>
    {assignments.map(assignment=><article key={assignment.id} className={panel}>
      <h2 className="text-xl font-semibold">{assignment.title}</h2>
      <p className="my-2 text-brand">{crewStatus[assignment.status as keyof typeof crewStatus]}</p>
      <p>{staffCalendarDate.format(new Date(assignment.starts))} – {staffCalendarDate.format(new Date(assignment.ends))}</p>
      <p className="my-2">{assignment.location} · {assignment.duty}{assignment.vehicle&&" · "+assignment.vehicle}</p>
      {assignment.instructions&&<p className="whitespace-pre-line text-zinc-300">{assignment.instructions}</p>}
      {assignment.finance&&<p className="my-3">Remunerație {assignment.finance.fee==null?"—":formatMoney(assignment.finance.fee)} · Achitat {formatMoney(assignment.finance.paid)}</p>}
      {["pending","proposed"].includes(assignment.status)&&<form action={saveStaff} className="mt-4 flex flex-wrap gap-2">
        <input name="operation" type="hidden" value="respond" /><input name="view" type="hidden" value="mine" /><input name="id" type="hidden" value={assignment.id} />
        <button className={primary} value="confirmed" name="status">Confirmă participarea</button>
        <button className={secondary} value="declined" name="status">Refuză</button>
      </form>}
    </article>)}
    {!assignments.length&&<p className="text-zinc-400">Nu ai evenimente repartizate.</p>}
    <section className={panel}><h2 className="mb-3 text-xl font-semibold">Declară indisponibilitate</h2>
      <form action={saveStaff} className={fields}>
        <input name="operation" type="hidden" value="absence" /><input name="view" type="hidden" value="mine" />
        <TextField name="starts" title="Început (ora României)" type="datetime-local" required /><DurationFields name="duration" value={480} />
        <button className={secondary}>Declară indisponibilitatea</button>
      </form>
    </section>
    <section className={panel}><h2 className="mb-3 text-xl font-semibold">Calendar pe telefon</h2><Subscriptions person={personId} />
      {feeds.map(feed=><form key={feed.id} action={saveStaff} className="mt-3">
        <input name="operation" type="hidden" value="revoke" /><input name="view" type="hidden" value="mine" /><input name="id" type="hidden" value={feed.id} />
        <button className={secondary}>Revocă abonamentul</button>
      </form>)}
    </section>
  </main>;
}
