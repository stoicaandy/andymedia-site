import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";

export async function GET(request:Request,{params}:{params:Promise<{size:string}>}) {
  const size=Number((await params).size);
  if (![32,180,192,512].includes(size)) return new Response(null,{status:404});
  const source=await readFile(resolve("public/logo/logo.svg"));
  const mask = new URL(request.url).searchParams.has("mask");
  const width = Math.floor(size * (mask ? .71 : .93));
  const image = await sharp(source).trim().resize(width, Math.floor(size * .6), {fit:"inside"}).png().toBuffer();
  const accent = {create:{width:Math.floor(width*.38), height:Math.max(1,Math.round(size*.012)), channels:3 as const, background:"#D4AF37"}};
  const icon=await sharp({create:{width:size,height:size,channels:3,background:"#080808"}})
    .composite([{input:image,gravity:"centre"},{input:accent,top:Math.round(size*.74),left:Math.floor((size-accent.create.width)/2)}]).png().toBuffer();
  return new Response(new Uint8Array(icon),{headers:{"Content-Type":"image/png"}});
}
