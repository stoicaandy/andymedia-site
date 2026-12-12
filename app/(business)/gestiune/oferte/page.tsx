import Link from "next/link";
import { requireBusinessAdmin } from "@/lib/business/server";
import { Brand, primary } from "../ui";
import HistoryList from "./HistoryList";

export const dynamic = "force-dynamic";

export default async function QuotesHistory() {
  const db = await requireBusinessAdmin();
  const { data, error } = await db.rpc("business_quote_list", { p_search: "", p_status: "", p_offset: 0 });
  if (error) throw new Error("Istoricul nu a putut fi încărcat.");
  return <main className="mx-auto max-w-6xl px-4 pb-14 pt-6 sm:px-7">
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><Link href="/gestiune" aria-label="Înapoi la gestiune"><Brand /></Link><h1 className="mt-4 text-3xl font-semibold">Istoric oferte</h1></div>
      <Link href="/gestiune/oferte/noua" className={primary}>Ofertă nouă</Link>
    </header>
    <HistoryList initial={data ?? []} />
  </main>;
}
