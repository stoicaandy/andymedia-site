import Link from "next/link";
import {businessClient} from "@/lib/business/server";
import {TextField,Label,field,panel,primary} from "../ui";
import {changeAccount} from "./actions";

export default async function Account({searchParams}:{searchParams:Promise<{stare?:string;cod?:string}>}){
  const args=await searchParams;
  const db=await businessClient();
  const user=(await db?.auth.getUser())?.data.user;
  const admin=user&&(await db?.rpc("business_is_admin"))?.data;
  const active=admin||user&&(await db?.rpc("business_staff",{p_operation:"self",p_data:{}}))?.data?.active;
  const verify=!active||args.cod==="1";
  return <main className="mx-auto grid max-w-xl gap-5 p-5">
    {active&&admin&&<Link className="text-brand" href="/gestiune?sectiune=administrativ">← Toate setările</Link>}
    <h1 className="text-3xl">Contul meu</h1>
    {args.stare&&<p role="status">{args.stare==="confirmare"?"Verifică mesajele de confirmare la adresa veche și la cea nouă.":args.stare==="livrare"?"Supabase nu a acceptat schimbarea. Verifică adresa și configurarea SMTP.":args.stare==="salvat"?"Modificările au fost salvate.":"Verifică datele, codul și parola sau solicită un cod nou."}</p>}
    {!verify&&user&&<form action={changeAccount} className={panel+" grid gap-3"}>
      <p className="break-all">E-mail · {user.email} · {admin?"Administrator":"Personal tehnic"}</p>
      <input type="hidden" name="operation" value="profile"/>
      <TextField name="name" title="Nume afișat" value={user.user_metadata?.full_name} required max={120}/>
      <TextField name="phone" title="Telefon" value={user.user_metadata?.phone} max={40}/>
      <button className={primary}>Salvează profilul</button>
    </form>}
    {!verify&&user&&<details className={panel}>
      <summary className="cursor-pointer">Schimbă adresa de e-mail</summary>
      <form action={changeAccount} className="mt-4 grid gap-3">
        <p>Schimbarea adresei de conectare necesită confirmare prin e-mail. Furnizorul implicit poate limita livrarea.</p>
        <input type="hidden" name="operation" value="email"/>
        <TextField name="email" type="email" title="Noua adresă de e-mail" max={254} required/>
        <TextField name="current" type="password" title="Parola actuală" autoComplete="current-password" required/>
        <button className={primary}>Solicită schimbarea adresei</button>
      </form>
    </details>}
    <form action={changeAccount} className={panel+" grid gap-3"}>
      <h2>{verify?"Activează contul sau recuperează parola":"Schimbă parola"}</h2>
      <input type="hidden" name="operation" value={verify?"code":"password"}/>
      {verify?<>
        <Label title="Tipul mesajului"><select name="type" className={field}><option value="invite">Invitație</option><option value="recovery">Recuperare</option><option value="email">Cod pentru cont existent</option></select></Label>
        <TextField type="email" name="email" title="E-mail" autoComplete="email" required/>
        <TextField name="code" title="Cod din e-mail" autoComplete="one-time-code" required/>
      </>:<TextField name="current" type="password" title="Parola actuală" autoComplete="current-password" required/>}
      {["password","repeat"].map((key,i)=><Label key={key} title={i?"Repetă parola":"Parolă nouă · minimum 12 caractere"}>
        <input className={field} name={key} type="password" minLength={12} maxLength={128} autoComplete="new-password" required/></Label>)}
      <button className={primary}>Salvează parola</button>
    </form>
    <Link href={active?admin?"/gestiune":"/gestiune/program":"/gestiune/autentificare"}>Înapoi</Link>
  </main>;
}
