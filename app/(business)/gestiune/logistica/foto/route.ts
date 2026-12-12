import { randomUUID } from "node:crypto";
import { mkdir,readFile,writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { businessClient, businessAccess } from "@/lib/business/server";
import { registryPath } from "@/lib/business/logistics-registry";
import { unitUuid } from "@/lib/business/units";

export const dynamic="force-dynamic";
const header={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const temp=process.env.NODE_ENV==="development"?process.env.ANDYMEDIA_PRIVATE_MEDIA_DIR:undefined;
const denied=(status:number)=>new Response(null,{status,headers:header});

export async function GET(request:Request) {
  const auth={db:await businessClient(),status:401};
  if (!auth.db) return denied(auth.status);
  const id=new URL(request.url).searchParams.get("id")??"";
  if (!unitUuid.test(id)) return denied(404);
  const box=await auth.db.rpc("business_logistics",{p_operation:"lookup",p_data:{id}});
  const ref=new URL(request.url).searchParams.get("v")??box.data?.photoId;
  if (!ref || !box.data?.photos?.includes(ref)) return denied(404);
  if (!unitUuid.test(ref)) return denied(404);
  const data=temp ? await readFile(join(temp,ref)).catch(()=>null):
    (await auth.db.storage.from("andymedia-private").download(`containers/${id}/${ref}`)).data;
  return data ? new Response(Buffer.isBuffer(data)?new Uint8Array(data):data,{headers:{...header,"Content-Type":"image/webp"}}):denied(404);
}

export async function POST(request:Request) {
  const auth=await businessAccess();
  if (!auth.db) return denied(auth.status);
  const origin=URL.parse(request.headers.get("origin")??"");
  if (!origin || origin.host!==request.headers.get("host") || request.headers.get("sec-fetch-site")==="cross-site") return denied(403);
  const length=Number(request.headers.get("content-length"));
  if (!length || length>2_600_000) return denied(413);
  const form=await request.formData();
  const id=String(form.get("id")??"");
  const file=form.get("photo");
  if (!unitUuid.test(id) || !(file instanceof File) || !file.size || file.size>2_500_000) return denied(422);
  const box=await auth.db.rpc("business_logistics",{p_operation:"lookup",p_data:{id}});
  if (!box.data?.container) return denied(404);
  if ((box.data.photos?.length??0)>=12) return denied(409);
  const photo=randomUUID();
  try {
    const source=sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:35_000_000});
    const {format}=await source.metadata();
    if (!format || !["jpeg","png","webp"].includes(format)) return denied(422);
    const data=await source.rotate().resize({width:1400,height:1400,fit:"inside",withoutEnlargement:true}).webp().toBuffer();
    if (temp) {
      await mkdir(temp,{recursive:true});
      await writeFile(join(temp,photo),data,{flag:"wx",mode:0o600});
    } else {
      const storage=await auth.db.storage.from("andymedia-private").upload(`containers/${id}/${photo}`,data,{contentType:"image/webp"});
      if (storage.error) return denied(503);
    }
    const result=await auth.db.rpc("business_logistics",{p_operation:"photo",p_data:{id,photo}});
    if (result.error) return denied(503);
    return new Response(null,{status:303,headers:{...header,Location:registryPath+"?container="+id+"&stare=salvat"}});
  } catch { return denied(422); }
}