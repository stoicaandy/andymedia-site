import Link from "next/link";
import { businessConfig } from "@/lib/business/supabase";
import { signIn } from "../actions";
import { Brand, primary, secondary, TextField } from "../ui";

export const dynamic = "force-dynamic";

export default async function BusinessLogin({ searchParams }: { searchParams: Promise<{ stare?: string; unitate?: string }> }) {
  const { stare, unitate } = await searchParams;
  const ready = Boolean(businessConfig());
  return <main className="mx-auto grid min-h-[calc(100dvh-6rem)] w-full max-w-[500px] place-items-center px-5 py-10 sm:px-8">
    <section className="w-full rounded-2xl border border-zinc-800 bg-[#181818] p-6 shadow-2xl sm:p-9">
      <Brand />
      <h1 className="mt-8 text-3xl font-semibold tracking-tight">Autentificare ANDYmedia PRO</h1>
      {stare === "acces" && <p role="alert" className="mt-4 text-sm text-brand">Contul nu are acces activ la gestiune.</p>}
      {stare === "invalid" && <p role="alert" className="mt-4 text-sm text-brand">Autentificarea nu a reușit. Verifică e-mailul și parola.</p>}
      {ready ? <form action={signIn} className="mt-6 grid gap-4">
        {unitate && <input type="hidden" name="unitate" value={unitate} />}
        <TextField name="email" title="E-mail" type="email" max={254} required autoComplete="username" />
        <TextField name="password" title="Parolă" type="password" max={128} required autoComplete="current-password" />
        <button className={primary} type="submit">Intră în gestiune</button>
      </form> : <p className="mt-5 text-sm leading-relaxed text-zinc-400">Gestiunea privată este disponibilă după configurarea conexiunii Supabase.</p>}
      <Link className={secondary+" mt-4"} href="/gestiune/cont?cod=1">Am un cod de activare sau recuperare</Link>
      {ready && stare === "acces" && <form action="/gestiune/deconectare" method="post" className="mt-4"><button className={secondary}>Închide sesiunea</button></form>}
    </section>
  </main>;
}
