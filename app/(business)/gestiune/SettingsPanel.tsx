import { InstallGuide, PushReadiness } from "./InstallApp";
import { backupReview } from "@/lib/business/operations";
import Image from "next/image";
import Link from "next/link";
import type { requireBusinessAdmin } from "@/lib/business/server";
import { canSyncInventory } from "@/lib/business/inventory";
import { field, panel, primary, secondary } from "./ui";
import { saveSettings } from "./actions";

type Database = Awaited<ReturnType<typeof requireBusinessAdmin>>;

function Card({title,children}:{title:string;children:React.ReactNode}) {
  return <section className={panel+" grid min-w-0 content-start gap-4"}>
    <h2 className="text-xl font-semibold">{title}</h2>{children}
  </section>;
}

export async function SettingsPanel({section,db}:{section:string;db:Database}) {
  const grid="grid gap-4 xl:grid-cols-2";
  const company="/gestiune?sectiune=societate";
  const lists="/gestiune/tarife/lista?setari=1";
  if(section==="integrari") return <div className={grid}>
    <Card title="Sanity">
      <p>{canSyncInventory()?"Sursa de inventar este configurată. Verifică diferențele înainte de sincronizare.":"Sursa de inventar nu este configurată."}</p>
      <Link className={secondary} href="/gestiune?sectiune=inventar">Starea sincronizării</Link>
      <Link className={secondary} href="/admin">Sanity Studio</Link>
    </Card>
    <Card title="Supabase">
      <p>Sesiune verificată. Baza de date a confirmat rolul de administrator.</p>
      <Link className={secondary} href="/gestiune?sectiune=utilizatori">Acces și permisiuni</Link>
    </Card>
    <Card title="Instalează ANDYmedia PRO"><InstallGuide /><PushReadiness /></Card>
    <Card title="Apple Calendar">
      <p>Gestionează abonamentele ICS. Păstrează fiecare adresă de abonament privată.</p>
      <Link className={secondary} href="/gestiune/echipe#calendar">Abonamente calendar</Link>
    </Card>
    <Card title="SMTP">
      <p>Livrare neverificată. La lansare, furnizorul implicit nu permitea șabloanele cu cod. Verifică SMTP și șabloanele înainte de invitații sau recuperări.</p>
      <a className={secondary} href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Supabase · Authentication</a>
    </Card>
  </div>;
  if(section==="identitate") return <div className={grid}>
    <Card title="Logo și antet">
      <Image src="/logo/logo.svg" width={220} height={88} alt="ANDYmedia" className="max-w-full"/>
      <p>{process.env.BUSINESS_PDF_HEADER_FILE?"Antet personalizat configurat pe server.":"Antet standard cu logo ANDYmedia."} Grafica se schimbă la publicare.</p>
      <Link className={secondary} href={company}>Datele emitentului</Link>
    </Card>
    <Card title="Configurarea documentelor">
      <Link className={secondary} href={lists}>Condițiile listelor de tarife</Link>
      <Link className={secondary} href="/gestiune?sectiune=comercial">Condițiile ofertelor</Link>
      <Link className={secondary} href="/gestiune/etichete">Etichete QR</Link>
      <Link className={secondary} href="/gestiune/documente-logistice">Documente logistice</Link>
    </Card>
  </div>;
  if(section==="securitate") return <div className={grid}>
    <Card title="Copii de siguranță">
      <p className="text-brand">{backupReview().review?"Reverifică arhivele":"Verificare manuală recentă"} · {new Date(backupReview().last).toLocaleDateString("ro-RO")}.</p>
      <p>28 decembrie 2026 · Copie criptată a tabelelor aplicației și arhivă Git. Verifică separat Auth, fișierele private și posibilitatea restaurării într-un mediu izolat.</p>
      <p>12 decembrie 2026 · Supabase înainte și după migrare, export Sanity cu imagini și arhivă Git.</p>
      <p>Panoul semnalează după 7 zile că verificarea manuală trebuie repetată. Nu verifică automat arhivele locale sau copiile furnizorului.</p>
      <a className={secondary} href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Verifică în Supabase · Database → Backups</a>
    </Card>
    <Card title="Acces și securitate">
      <p>Schimbarea parolei solicită parola actuală și închide celelalte sesiuni la salvare.</p>
      <Link className={secondary} href="/gestiune/cont">Schimbă parola</Link>
      <Link className={secondary} href="/gestiune?sectiune=utilizatori">Verifică permisiunile</Link>
    </Card>
  </div>;

  const users=section==="utilizatori";
  const {data,error}=await db.rpc("business_settings",{p_data:{operation:users?"administrators":"read"}});
  if(users) return <div className={grid}>
    <Card title="Administratori">
      {error&&<p role="alert">Lista administratorilor nu a putut fi încărcată.</p>}
      {data?.admins?.map(a=><div key={a.id} className="grid gap-3">
        <p className="break-all">{a.email} · {a.active?"Activ":"Inactiv"}{a.self?" · contul meu":""}</p>
        {!a.self&&<form action={saveSettings} className="grid gap-3">
          <input type="hidden" name="section" value={section}/>
          <input type="hidden" name="id" value={a.id}/>
          <input type="hidden" name="active" value={String(!a.active)}/>
          <label><input type="checkbox" required name="confirm"/> Confirm modificarea accesului pentru această adresă</label>
          <button className={secondary}>{a.active?"Dezactivează":"Reactivează"} administratorul</button>
        </form>}
      </div>)}
      <Link href="/gestiune/cont" className={secondary}>Contul meu</Link>
    </Card>
    <Card title="Tehnicieni">
      <p>Deschide fișa persoanei pentru a configura rolul, accesul la program și logistica QR. Verifică livrarea codurilor înainte de a trimite invitații.</p>
      <Link className={primary} href="/gestiune/echipe#personal">Personal și permisiuni</Link>
      <Link className={secondary} href="/gestiune?sectiune=integrari">Verifică integrările</Link>
    </Card>
  </div>;
  const commercial=section==="comercial";
  return <div className={grid}>
    <Card title={commercial?"Valabilitatea ofertelor":"Seria ofertelor"}>
      {error||!data?<p role="alert">Configurarea nu este disponibilă. Verifică migrarea setărilor.</p>:
        <form action={saveSettings} className="grid gap-4">
          <input type="hidden" name="section" value={section}/>
          <input type="hidden" name="revision" value={data.revision}/>
          {commercial?<><label>Zile de la crearea ofertei
            <input className={field} type="number" min={1} max={365} name="days" defaultValue={data.days??""}/></label>
            <p>Lasă liber pentru completare manuală. Se aplică numai ofertelor noi și poți modifica data în editor.</p></>:
            <><p>Următorul număr estimat · {data.prefix&&data.prefix+"-"}{String(data.next).padStart(3,"0")}/{data.year}</p>
              <label>Prefix opțional · maximum 10 litere latine sau cifre
                <input className={field} name="prefix" maxLength={10} pattern="[a-zA-Z0-9]{0,10}" defaultValue={data.prefix}/></label>
              <p>Contorul anual continuă automat. Schimbarea prefixului păstrează numerele deja rezervate și documentele emise.</p></>}
          <button className={primary}>Salvează {commercial?"valabilitatea":"seria"}</button>
        </form>}
    </Card>
    {commercial?<Card title="Tarife și închiriere">
      <p>Moneda tarifelor private este RON. Regimul TVA și condițiile contractuale se salvează în fișa companiei.</p>
      <Link className={secondary} href={company+"#comercial"}>TVA și condiții de închiriere</Link>
      <Link className={secondary} href={lists}>Condiții pentru listele de tarife</Link>
    </Card>:<Card title="Documente emise">
      <Link className={secondary} href="/gestiune/oferte">Istoric oferte</Link>
      <Link className={secondary} href="/gestiune/documente-logistice#arhiva">Arhiva documentelor</Link>
    </Card>}
  </div>;
}
