import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";

export async function GET(_request:Request,{params}:{params:Promise<{size:string}>}) {
  const size=Number((await params).size);
  if (![180,192,512].includes(size)) return new Response(null,{status:404});
  const source=await readFile(resolve("public/logo/logo.svg"));
  const image=await sharp(source).resize(Math.floor(size*.81),Math.floor(size*.64),{fit:"inside"}).png().toBuffer();
  const icon=await sharp({create:{width:size,height:size,channels:3,background:"#080808"}})
    .composite([{input:image,gravity:"centre"}]).png().toBuffer();
  return new Response(new Uint8Array(icon),{headers:{"Content-Type":"image/png"}});
}