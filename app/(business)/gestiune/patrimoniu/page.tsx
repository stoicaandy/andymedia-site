import Link from "next/link";
import { requireBusinessAdmin } from "@/lib/business/server";
import { Check, field, fields, Label, Notice, panel, primary, secondary, TextField } from "../ui";
import { saveAssetFlags } from "./actions";

export const dynamic="force-dynamic";
const kinds={rental:"Închiriere",internal:"Uz intern",it:"Infrastructură IT",tools:"Scule și accesorii",spares:"Piese de schimb",consumables:"Consumabile"};
const owners={company:"Societate",individual:"Persoană fizică",partner:"Colaborator","third-party":"Terț"};

export default async function AssetPage({searchParams}:{searchParams:Promise<{id?:string;stare?:string;q?:string}>}) {
  const db=await requireBusinessAdmin();
  const args=await searchParams;
  const result=await db.from("business_inventory").select("*").order("title");
  if (result.error) throw Error("Registrul patrimonial nu a putut fi încărcat.");
  const term=typeof args.q==="string"?args.q.toLocaleLowerCase("ro"):"";
  const assets=(result.data??[]).filter(item=>!item.archived&&(!term||item.title.toLocaleLowerCase("ro").includes(term)));
  const current=(result.data??[]).find(item=>item.id===args.id&&!item.archived);
  return <main className="grid gap-4 p-4 sm:p-8">
    <h1 className="text-3xl font-semibold">Patrimoniu intern</h1>
    <Notice state={args.stare} />
    <div><Link className={primary} href="/gestiune/logistica">Înregistrează bunuri</Link></div>
    {current && <form action={saveAssetFlags} className={panel+" grid gap-3"}>
      <input type="hidden" name="id" value={current.id} />
      <h2 className="text-xl">{current.title}</h2>
      <div className="flex flex-wrap gap-3">
        {current.sanity_id&&<Link className={secondary} href={"/gestiune/editorial/echipamente?id="+encodeURIComponent(current.sanity_id)}>Date și imagini pentru website</Link>}
        <Link className={secondary} href={"/gestiune?sectiune=tarife&pozitie="+current.id}>Istoric și tarif privat</Link>
        <Link className={secondary} href={"/gestiune/logistica?model="+current.id}>Unități, loturi și containere</Link>
      </div>
      <div className={fields}>
        <Label title="Categorie patrimonială"><select name="kind" className={field} defaultValue={current.asset_kind??"rental"}>
          {Object.entries(kinds).map(([key,title])=><option key={key} value={key}>{title}</option>)}</select></Label>
        <Label title="Tip proprietar"><select name="ownerType" className={field} defaultValue={current.asset_owner_type??""}>
          <option value="">Necunoscut sau nespecificat</option>{Object.entries(owners).map(([key,title])=><option key={key} value={key}>{title}</option>)}</select></Label>
        <TextField name="owner" title="Denumire proprietar, dacă este confirmată" value={current.asset_owner} max={180} />
      </div>
      <div className={fields}>
        <p className="text-sm text-zinc-300 sm:col-span-2">Doar categoria Închiriere, cu opțiunea Tarifabil bifată, permite includerea în oferte, liste și publicarea explicită. Pentru celelalte bunuri aceste opțiuni se dezactivează la salvare. Verifică separat orice pagină deja publicată în Sanity.</p>
        <Check title="Inventariabil" name="register" checked={current.asset_register} />
        <Check title="Etichete QR" name="qr" checked={current.asset_qr} />
        <Check title="Rezervabil" name="reservable" checked={current.asset_reservable} />
        <Check title="Include în ofertele noi dacă este tarifabil" name="quotes" checked={current.show_in_quotes!==false} />
        <Check title="Include în lista de tarife dacă este tarifabil" name="rates" checked={current.show_in_rates!==false} />
        <Check title="Tarifabil" name="rentable" checked={current.asset_rentable} />
        <Check title="Eligibil pentru publicare explicită" name="public" checked={current.asset_public} />
        <Check title="Disponibil pentru utilizare internă" name="internal" checked={current.asset_internal} />
      </div>
      <p className="text-sm text-zinc-400">Pentru o pagină deja publicată, editează vizibilitatea și în catalogul editorial.</p>
      <button className={primary}>Salvează configurarea</button>
    </form>}
    <section className={panel}>
      <form className="flex flex-wrap items-end gap-3"><TextField name="q" title="Caută model" value={args.q} /><button className={secondary}>Caută</button></form>
      <ul className="mt-4 divide-y divide-white/10">{assets.map(item=><li key={item.id} className="flex flex-wrap justify-between gap-3 py-2">
        <span>{item.title} · {kinds[(item.asset_kind??"rental") as keyof typeof kinds]}</span>
        <Link className={secondary} href={"/gestiune/patrimoniu?id="+item.id}>Configurează</Link>
      </li>)}</ul>
    </section>
  </main>;
}
