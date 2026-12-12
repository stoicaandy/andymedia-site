import { readPublishedEquipmentPhoto } from "@/lib/business/editorial-photos";

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const image = await readPublishedEquipmentPhoto((await params).file);
  return image ? new Response(new Uint8Array(image), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "no-store" },
  }) : new Response(null, { status: 404 });
}
