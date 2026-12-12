import { randomUUID } from "node:crypto";
import { requireBusinessAdmin } from "@/lib/business/server";
import { logisticsTitles } from "@/lib/business/logistics";
import { businessDate, field, fields, Label, panel, primary, secondary } from "../ui";
import SharePdf from "../oferte/SharePdf";

export const dynamic = "force-dynamic";
const endpoint="/gestiune/documente-logistice/pdf";
export default async function Documents({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}) {
  const db=await requireBusinessAdmin();
  const params=await searchParams;
  const page=Math.min(1000000,Math.max(1,Math.floor(Number(params.page)||1)));
  const filters=Object.fromEntries(["kind","q","number","project","beneficiary","from","to"].map(key=>[key,String(params[key]??"").trim().slice(0,200)]));
  const link=(n:number)=>"?"+new URLSearchParams({...filters,page:String(n)})+"#arhiva";
  const [production,units,history]=await Promise.all([
    db.rpc("business_production",{p_operation:"list",p_data:{}}),
    db.rpc("business_units",{p_operation:"list",p_data:{}}),
    db.rpc("business_archive",{p_data:{...filters,page}}),
  ]);
  if (production.error || units.error) throw Error("Documentele logistice nu sunt disponibile.");
  const docs=history.data?.documents??[];
  const issued=docs.find(doc=>doc.kind==="logistics"&&doc.id===params.emis);
  return <main className="grid gap-5 p-4 sm:p-8">
    <h1 className="text-3xl font-semibold">Documente logistice PDF</h1>
    {issued && <section className={panel}><h2 className="mb-3 text-lg">{issued.title} · emis</h2>
      <SharePdf href={endpoint+"?id="+issued.id} number={String(issued.number)} label={issued.title} /> </section>}
    <form className={panel+" grid gap-4"} action={endpoint} method="post">
      <input type="hidden" name="id" value={randomUUID()} />
      <div className={fields}>
        <Label title="Document"><select className={field} name="kind">{Object.entries(logisticsTitles).map(([key,title])=><option key={key} value={key}>{title}</option>)}</select></Label>
        <Label title="Proiect"><select className={field} name="project"><option value="">Alege pentru documentele de eveniment</option>
          {production.data?.projects.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></Label>
        <Label title="Unitate"><select className={field} name="unit"><option value="">Alege pentru fișa individuală</option>
          {units.data?.units?.map(item=><option key={item.id} value={item.id}>{item.unit_number} · {item.title}</option>)}</select></Label>
        <Label title="Beneficiar pentru arhivă (opțional)"><input className={field} name="beneficiary" maxLength={200}/></Label>
        <Label title="Destinație"><select className={field} name="recipient">
          <option value="internal">Intern</option><option value="external">Pentru terți · predare-primire sau fișă de producție</option>
        </select></Label>
      </div>
      <div className="flex flex-wrap gap-3">
        <button className={secondary} name="operation" value="preview" formTarget="_blank">Previzualizează</button>
        <button className={primary} name="operation" value="issue">Emite și arhivează</button>
      </div>
    </form>
    <section id="arhiva" className={panel}>
      <h2 className="text-xl">Arhiva documentelor emise</h2>
      <form className={fields+" my-4"} action="/gestiune/documente-logistice#arhiva">
        <Label title="Tip"><select className={field} name="kind" defaultValue={filters.kind}>
          <option value="">Toate documentele</option><option value="quote">Oferte</option><option value="rates">Liste de tarife</option>
          <option value="logistics">Toate documentele logistice</option>
          {Object.values(logisticsTitles).map(title=><option key={title}>{title}</option>)}
        </select></Label>
        {Object.entries({q:"Caută",number:"Număr / ID",project:"Proiect",beneficiary:"Beneficiar",from:"De la",to:"Până la"}).map(([key,title])=>
          <Label key={key} title={title}><input className={field} name={key} defaultValue={filters[key]} type={["from","to"].includes(key)?"date":"search"}/></Label>)}
        <button className={primary}>Filtrează</button><a className={secondary} href="/gestiune/documente-logistice#arhiva">Resetează</a>
      </form>
      {history.error?<p role="alert">Arhiva nu poate fi citită. Verifică perioada și conexiunea.</p>:<p>{history.data?.total} documente · pagina {page}</p>}
      <ul className="divide-y divide-white/10">{docs.map(doc=>{
        const url=doc.kind==="quote"?"/gestiune/oferte/"+doc.id+"/pdf":(doc.kind==="rates"?"/gestiune/tarife/pdf":endpoint)+"?id="+doc.id;
        return <li key={doc.id} className="flex flex-wrap items-center gap-3 py-3">
          <span>{[doc.title,doc.number,doc.project,doc.beneficiary,businessDate.format(new Date(doc.created_at))].filter(Boolean).join(" · ")}</span>
          <a className={secondary} target="_blank" rel="noopener" href={url+(doc.kind==="quote"?"?":"&")+"inline=1"}>Vezi PDF</a>
          <a className={secondary} href={url}>Descarcă</a></li>})}</ul>
      {page>1&&<a className={secondary} href={link(page-1)}>Pagina anterioară</a>}
      {page*20<(history.data?.total??0)&&<a className={secondary} href={link(page+1)}>Pagina următoare</a>}
    </section>
  </main>;
}