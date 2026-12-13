import Link from "next/link";
import { requireBusinessAdmin } from "@/lib/business/server";
import { editorialModules } from "@/lib/business/platform";
import { editorialWritable,productionEditor } from "@/lib/business/editorial-store";
import { panel,primary,secondary } from "../ui";

export const dynamic="force-dynamic";

export default async function Website(){
  await requireBusinessAdmin();
  return <main className="grid gap-5 p-4 sm:p-8">
    <h1 className="text-3xl font-semibold">Website</h1>
    <p>{productionEditor()?"Sanity · Publicarea modifică website-ul. Verifică mai întâi ciorna.":editorialWritable()?"Mediu de test":"Editare indisponibilă"}</p>
    <div className="flex flex-wrap gap-3">
      <Link className={primary} href="/gestiune/editorial/parteneri?id=nou">Adaugă artist</Link>
      <Link className={secondary} href="/gestiune/editorial/noutati?id=nou">Adaugă noutate</Link>
      <Link className={secondary} href="/gestiune/editorial/portofoliu?id=nou">Adaugă proiect în portofoliu</Link>
    </div>
    <div className="grid gap-4 sm:grid-cols-2">
      {[
        ["Pagini și contact","acasa","despre-noi","servicii","contact","cere-oferta"],
        ["Booking și artiști","parteneri","booking"],
        ["Publicații","noutati","portofoliu","promotii"],
        ["Catalog public","echipamente","categorii"],
      ].map(([label,...keys])=><section className={panel} key={label}>
        <h2 className="mb-3 text-xl font-semibold">{label}</h2>
        {label==="Booking și artiști"&&<p className="mb-3 text-sm text-zinc-300">În fișa artistului alegi categoria Booking, fotografia, telefonul și clipul YouTube. Pagina Booking conține formularul de înscriere.</p>}
        <div className="grid gap-2">{keys.map(key=><Link className={secondary} key={key} href={"/gestiune/editorial/"+key}>{editorialModules.find(m=>m.key===key)?.label}</Link>)}</div>
      </section>)}
    </div>
    <section className={panel}><h2 className="mb-2 text-xl">Fotografii, videoclipuri și SEO</h2>
      <p>Editează materialele în fișa căreia îi aparțin. Deschide o fișă pentru a vedea fotografia, încadrarea și câmpurile disponibile.</p>
      <Link className={secondary+" mt-3"} href="/">Vezi website-ul public</Link>
    </section>
  </main>
}
