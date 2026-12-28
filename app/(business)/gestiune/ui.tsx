import Image from "next/image";
import Label from "./FieldLabel";
export { Label };

export const field = "min-h-11 w-full rounded-lg border border-zinc-700 bg-[#131313] px-3 py-2 text-base text-zinc-100 outline-none focus:border-brand";
export const primary = "brand-primary inline-flex min-h-11 items-center justify-center rounded-xl border px-3 py-2.5 text-xs font-medium uppercase tracking-[0.12em] transition disabled:cursor-not-allowed disabled:opacity-45 sm:px-4";
export const secondary = "inline-flex min-h-11 items-center justify-center rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-brand/50 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-45 sm:px-4";
export const panel = "min-w-0 rounded-2xl border border-white/10 bg-black/55 p-4 backdrop-blur-md sm:p-6";
export const fields = "grid gap-4 sm:grid-cols-2";

export function Brand() {
  return <div className="flex items-center gap-3">
    <Image src="/logo/logo.svg" alt="ANDYmedia" width={136} height={54} priority className="h-auto w-28 sm:w-32" />
    <span className="border-l border-zinc-700 pl-3 text-xs font-semibold tracking-widest text-brand">PRO</span>
  </div>;
}

export function TextField({ title, name, value, max, type = "text", required = false, autoComplete }: {
  title: string; name: string; value?: string | number | null; max?: number; type?: string; required?: boolean; autoComplete?: string;
}) {
  return <Label title={title}><input name={name} defaultValue={value ?? ""} maxLength={max} type={type}
    required={required} autoComplete={autoComplete} className={field} /></Label>;
}

export function DurationFields({ value, name, maximumHours=8760, title="Durată facturată" }: { value?: number | null; name: string; maximumHours?:number; title?:string }) {
  return <fieldset className="grid grid-cols-2 gap-3">
    <legend className="mb-1.5 text-sm text-zinc-300">{title}</legend>
    <Label title="Ore"><input className={field} name={name + "Hours"} type="number" min={0} max={maximumHours}
      defaultValue={value == null ? "" : Math.floor(value / 60)} /></Label>
    <Label title="Minute"><input className={field} name={name + "Minutes"} type="number" min={0} max={59}
      defaultValue={value == null ? "" : value % 60} /></Label>
  </fieldset>;
}

export function Notes({ title, name, value, max = 2000 }: { title: string; name: string; value?: string; max?: number }) {
  return <Label title={title}><textarea className={field} name={name} rows={3} maxLength={max} defaultValue={value ?? ""} /></Label>;
}

export function Check({ title, name, checked }: { title: string; name: string; checked?: boolean }) {
  return <label className="flex min-h-11 items-center gap-3 text-sm text-zinc-300">
    <input className="size-4 shrink-0 accent-brand" type="checkbox" name={name} defaultChecked={checked} />{title}
  </label>;
}

const notices: Record<string, string> = {
  salvat: "Modificările au fost salvate.",
  invalid: "Verifică valorile și câmpurile obligatorii.",
  conflict: "Datele selectate s-au schimbat sau intră în conflict cu o poziție existentă. Verifică selecția și încearcă din nou.",
  eroare: "Operațiunea nu a putut fi finalizată. Verifică datele și conexiunea.",
};

export function Notice({ state }: { state?: string }) {
  const message = state && Object.hasOwn(notices, state) ? notices[state] : null;
  return message ? <p role={state === "salvat" ? "status" : "alert"}
    className="mb-5 rounded-lg border border-zinc-700 bg-zinc-900 p-3 text-sm text-zinc-100">{message}</p> : null;
}

export const businessDate = new Intl.DateTimeFormat("ro-RO", { dateStyle: "medium", timeZone: "Europe/Bucharest" });
