import { businessAccess } from "@/lib/business/server";
import { readEditorPhoto } from "@/lib/business/editorial-photos";

export const dynamic="force-dynamic";

export async function GET(_request: Request, {params}: {params: Promise<{file:string}>}) {
  const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"};
  const access=await businessAccess();
  if (!access.db) return new Response(null,{status:access.status,headers});
  const image=await readEditorPhoto((await params).file);
  return image?new Response(new Uint8Array(image),{headers:{...headers,"Content-Type":"image/webp"}}):
    new Response(null,{status:404,headers});
}
