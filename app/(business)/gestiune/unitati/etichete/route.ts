import { defaultLabel } from "@/lib/business/units";
import { readFile } from "node:fs/promises";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import sharp from "sharp";
import { resolve } from "node:path";
import { businessAccess } from "@/lib/business/server";
import { unitUuid } from "@/lib/business/units";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const headers = { "Cache-Control":"private, no-store", "X-Robots-Tag":"noindex, nofollow" };
const mm = (value: number) => value * 72 / 25.4;

export async function GET(request: Request) {
  return documentFor(request, new URL(request.url).searchParams);
}

export async function POST(request: Request) {
  const form = await request.formData();
  const params = new URLSearchParams();
  for (const [key,value] of form) if (typeof value === "string") params.append(key,value);
  return documentFor(request,params);
}

async function documentFor(request: Request, params: URLSearchParams) {
  const auth = await businessAccess();
  if (!auth.db) return new Response(null,{status:auth.status,headers});
  const url = new URL(request.url);
  const format = (params.get("format") || defaultLabel).split("x").map(Number);
  const [width,height] = format;
  const margin = Number(params.get("margin") || 8);
  const gap = Number(params.get("gap") || 3);
  const sheet = !params.has("individual");
  const origin = URL.parse(process.env.ANDYMEDIA_PRO_ORIGIN || (process.env.NODE_ENV === "development"
    ? "http://" + (request.headers.get("host") ?? url.host) : ""));
  if (!origin || (process.env.NODE_ENV !== "development" && origin.protocol !== "https:") ||
      format.length !== 2 || !Number.isFinite(width) || !Number.isFinite(height) ||
      width < 40 || width > 100 || height < 20 || height > 60 || width < height + 12 ||
      !Number.isFinite(margin) || margin < 3 || margin > 25 || !Number.isFinite(gap) || gap < 0 || gap > 20) {
    return new Response("Verifică originea aplicației și dimensiunile etichetelor.",{status:422,headers});
  }
  const ids = params.getAll("id");
  if (ids.some(id => !unitUuid.test(id)) || (request.method==="POST" && !ids.length && !params.has("all"))) {
    return new Response("Selectează cel puțin o etichetă.",{status:422,headers});
  }
  const [inventory,registry,lotRegistry,models] = await Promise.all([
    auth.db.rpc("business_units",{p_operation:"list",p_data:{}}),
    auth.db.rpc("business_logistics",{p_operation:"list",p_data:{}}),
    params.has("lot") ? auth.db.rpc("business_technical_lots",{p_operation:"list",p_data:{}}) : null,
    auth.db.from("business_inventory").select("id,asset_qr,archived"),
  ]);
  if (inventory.error || registry.error || lotRegistry?.error || models.error) return new Response(null,{status:503,headers});
  const disabled=new Set(models.data?.filter(item=>item.asset_qr===false||item.archived).map(item=>item.id));
  const batch=params.get("batch");
  if (batch && !unitUuid.test(batch)) return new Response(null,{status:422,headers});
  const batchUnits = new Set(registry.data?.acquisitionUnits?.filter(unit=>unit.acquisition_id===batch).map(unit=>unit.id));
  const batchBoxes = new Set(registry.data?.members?.filter(item=>batchUnits.has(item.unit_id)).map(item=>item.container_id));
  const all = [
    ...(inventory.data?.units ?? []).filter(unit=>!disabled.has(unit.inventory_id) && (!batch || batchUnits.has(unit.id))),
    ...(registry.data?.containers ?? []).filter(box=> !batch || batchBoxes.has(box.id)).map(box=>({
      id:box.id,unit_number:box.code,title:box.label,technical:box.technical,acquisition_id:box.acquisition_id,
    })),
  ];
  const wanted=new Set(ids);
  const selected = all.filter(unit => wanted.size ? wanted.has(unit.id) : unit.technical !== "retired");
  if (!selected.length || (!sheet && selected.length !== 1)) return new Response("Alege o singură etichetă pentru formatul individual.",{status:422,headers});
  const labels = selected.map(unit => ({ unit, qr: QRCode.create(origin.origin + "/gestiune/u/" + unit.id,{errorCorrectionLevel:"M"}).modules }));
  if (labels.some(({qr}) => (height - 3) / (qr.size+8) < .30)) {
    return new Response("Codul necesită o etichetă mai înaltă sau o adresă mai scurtă.",{status:422,headers});
  }

  const logo = await sharp(await readFile(resolve("public/logo/logo.svg")),{density:240}).trim().resize({width:600}).png().toBuffer();
  const pdf = new PDFDocument({size:sheet ? "A4" : [mm(width),mm(height)],margin:0,info:{Title:"Etichete inventar ANDYmedia"}});
  pdf.registerFont("Noto",resolve("node_modules/@expo-google-fonts/noto-sans/400Regular/NotoSans_400Regular.ttf"));
  const buffer = new Promise<Buffer>((ok,fail) => {
    const chunks:Buffer[]=[];
    pdf.on("data",chunk => chunks.push(chunk));
    pdf.on("end",() => ok(Buffer.concat(chunks)));
    pdf.on("error",fail);
  });
  const w = mm(width), h = mm(height), inset = mm(1.5);
  const columns = sheet ? Math.floor((pdf.page.width-mm(2*margin-gap))/(w+mm(gap))) : 1;
  const lines = sheet ? Math.floor((pdf.page.height-mm(2*margin-gap))/(h+mm(gap))) : 1;
  const perPage = columns * lines;
  labels.forEach(({unit,qr},index) => {
    if (index && index%perPage===0) pdf.addPage();
    const x = sheet ? mm(margin)+(index%columns)*(w+mm(gap)) : 0;
    const y = sheet ? mm(margin)+Math.floor(index%perPage/columns)*(h+mm(gap)) : 0;
    const square = h-2*inset;
    const qrX = x+w-square-inset;
    const qrY = y+inset;
    const cell = square/(qr.size+8);
    pdf.rect(x,y,w,h).fill("#080808");
    pdf.rect(qrX,qrY,square,square).fill("white");
    for (let row=0; row<qr.size; row++) for (let col=0; col<qr.size; col++) {
      if (qr.get(row,col)) pdf.rect(qrX+(col+4)*cell,qrY+(row+4)*cell,cell+.04,cell+.04);
    }
    pdf.fill("black");
    const textWidth = qrX-x-3*inset;
    const lot=unit.acquisition_id ? lotRegistry?.data?.lots?.find(item=>item.id===unit.acquisition_id) : undefined;
    if (lot) pdf.rect(x+inset,y+h*.94,textWidth,mm(.6)).fill(lot.color);
    pdf.image(logo,x+inset,y+inset,{ fit:[textWidth,h*.40] });
    let font = width >= 60 ? 10 : 8;
    pdf.font("Noto").fontSize(font);
    while (font>5 && pdf.widthOfString(unit.unit_number)>textWidth) pdf.fontSize(--font);
    pdf.fillColor("white").text(unit.unit_number,x+inset,y+h*.45,{width:textWidth,height:h*.24,ellipsis:true});
    if (lot || params.has("model")) pdf.fontSize(6).text(lot?.label??unit.title,x+inset,y+h*.72,{width:textWidth,height:h*.19,ellipsis:true});
  });
  pdf.end();
  return new Response(new Uint8Array(await buffer),{headers:{...headers,"Content-Type":"application/pdf",
    "Content-Disposition":(params.has("inline") ? "inline" : "attachment")+'; filename="ANDYmedia-etichete-inventar.pdf"'}});
}
