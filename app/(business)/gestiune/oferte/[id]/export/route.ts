import { businessAccess } from "@/lib/business/server";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "X-Content-Type-Options": "nosniff" };

function csvCell(value: string | number) {
  const raw = String(value);
  const safe = typeof value === "string" && /^[\s]*[=+@-]/u.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await businessAccess();
  if (!access.db) return new Response(null, { status: access.status, headers });
  const { id } = await params;
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) return new Response(null, { status: 404, headers });
  const result = await access.db.from("business_quotes").select("issued_document").eq("id", id).maybeSingle();
  if (result.error) return new Response(null, { status: 503, headers });
  const snapshot = result.data?.issued_document;
  if (!snapshot) return new Response(null, { status: 404, headers });
  const name = `ANDYmedia-oferta-${snapshot.number.replace(/[^0-9-]/g, "-")}`;
  if (new URL(request.url).searchParams.get("format") === "csv") {
    const rows = [
      ["Ofertă", "Beneficiar", "Eveniment", "Poziție", "Unitate", "Cantitate", "Durată", "Tarif unitar (bani)", "Discount linie (bani)", "Total linie (bani)"],
      ...snapshot.lines.map((line) => [snapshot.number, snapshot.client.name, snapshot.event, line.title, line.unit,
        line.quantity / 1000, line.duration / 1000, line.amount ?? "", line.lineDiscount, line.total]),
    ];
    return new Response("\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n"), { headers: {
      ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.csv"`,
    } });
  }
  return Response.json(snapshot, { headers: { ...headers, "Content-Disposition": `attachment; filename="${name}.json"` } });
}
