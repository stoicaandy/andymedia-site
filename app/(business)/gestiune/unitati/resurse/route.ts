import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { businessAccess } from "@/lib/business/server";
import { unitUuid, unitsPath } from "@/lib/business/units";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff" };
const bucket = "andymedia-private";
const directory = process.env.NODE_ENV === "development" ? process.env.ANDYMEDIA_PRIVATE_MEDIA_DIR : undefined;
const deny = (status: number) => new Response(null,{status,headers});

export async function GET(request: Request) {
  const auth = await businessAccess();
  if (!auth.db) return deny(auth.status);
  const params = new URL(request.url).searchParams;
  const unit = params.get("unit") ?? "";
  const id = params.get("id") ?? "";
  if (!unitUuid.test(unit) || !unitUuid.test(id)) return deny(404);
  const {data,error} = await auth.db.rpc("business_unit_resources",{p_unit:unit,p_id:id,p_filename:null,p_mime:null,p_shared:false});
  const file = data?.[0];
  if (!file || error) return deny(404);
  const object = directory ? await readFile(join(directory,id)).catch(()=>null) :
    (await auth.db.storage.from(bucket).download(`units/${file.unit_id}/${id}`)).data;
  if (!object) return deny(404);
  const body = Buffer.isBuffer(object) ? new Uint8Array(object) : object;
  return new Response(body,{headers:{...headers,"Content-Type":file.mime,
    "Content-Disposition":(file.mime==="image/webp"&&params.has("inline")?"inline":"attachment")+'; filename="'+file.filename+'"'}});
}

export async function POST(request: Request) {
  const auth = await businessAccess();
  if (!auth.db) return deny(auth.status);
  const origin = URL.parse(request.headers.get("origin") ?? "");
  if (!origin || origin.host !== request.headers.get("host") || request.headers.get("sec-fetch-site")==="cross-site") return deny(403);
  const length = Number(request.headers.get("content-length"));
  if (!length || length>2_600_000) return deny(413);
  const form = await request.formData();
  const file = form.get("file");
  const unit = String(form.get("unit")??"");
  if (!(file instanceof File) || !file.size || file.size>2_500_000 || !unitUuid.test(unit)) return deny(422);
  const existing = await auth.db.rpc("business_units",{p_operation:"read",p_data:{id:unit}});
  if (!existing.data?.unit || existing.error) return deny(404);
  const id=randomUUID();
  const name=file.name.replace(/\.[^.]*$/,"").normalize("NFD").replace(/\p{Diacritic}/gu,"").replace(/[^a-zA-Z0-9_-]+/g,"-").slice(0,100) || "fisier";
  let bytes=Buffer.from(await file.arrayBuffer());
  let mime="application/pdf";
  let extension="pdf";
  try {
    if (!bytes.subarray(0,5).equals(Buffer.from("%PDF-")) || !bytes.subarray(-128).includes(Buffer.from("%%EOF"))) {
      const image=sharp(bytes,{limitInputPixels:35_000_000});
      const metadata=await image.metadata();
      if (!metadata.format || !["jpeg","png","webp"].includes(metadata.format)) return deny(422);
      bytes=Buffer.from(await image.rotate().resize({width:1600,height:1600,fit:"inside",withoutEnlargement:true}).webp().toBuffer());
      mime="image/webp";
      extension="webp";
    }
    if (directory) {
      await mkdir(directory,{recursive:true});
      await writeFile(join(directory,id),bytes,{flag:"wx",mode:0o600});
    } else {
      const saved=await auth.db.storage.from(bucket).upload(`units/${unit}/${id}`,bytes,{contentType:mime,upsert:false});
      if (saved.error) return deny(503);
    }
    const result=await auth.db.rpc("business_unit_resources",{p_unit:unit,p_id:id,p_filename:name+"."+extension,p_mime:mime,p_shared:form.has("modelShared")});
    if (result.error) return deny(503);
    return new Response(null,{status:303,headers:{...headers,Location:unitsPath+"?id="+unit+"&stare=salvat"}});
  } catch { return deny(422); }
}
