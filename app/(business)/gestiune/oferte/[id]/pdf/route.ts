import { createHash } from "node:crypto";
import { businessAccess } from "@/lib/business/server";
import { renderQuotePdf } from "@/lib/business/pdf/render";
import { calculateQuote, initialQuote } from "@/lib/business/quotes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const noCache = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await businessAccess();
  if (!access.db) return new Response(null, { status: access.status, headers: noCache });
  const { id } = await params;
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) return new Response(null, { status: 404, headers: noCache });
  const isPreview = new URL(request.url).searchParams.get("preview") === "1";
  try {
    let bytes: Buffer;
    let name = "ANDYmedia-previzualizare.pdf";
    if (isPreview) {
      const candidate = await access.db.rpc("business_quote_preview", { p_id: id });
      if (candidate.data) bytes = await renderQuotePdf(candidate.data, true);
      else {
        const draft = await access.db.from("business_quotes").select("draft_options,status").eq("id",id).maybeSingle();
        if (draft.error || !draft.data || draft.data.status!=="draft") return new Response(null,{status:404,headers:noCache});
        const input={...initialQuote,...draft.data.draft_options};
        const [issuer,buyer]=await Promise.all([
          access.db.from("business_company").select("*").maybeSingle(),
          input.clientId?access.db.from("business_clients").select("*").eq("id",input.clientId).maybeSingle():null,
        ]);
        if (issuer.error || buyer?.error) return new Response(null,{status:503,headers:noCache});
        const company={name:"ANDYmedia",tax_id:"",registration_no:"",billing_address:"",bank:"",iban:"",email:"",phone:"",...issuer.data,
          vat_registered:issuer.data?.vat_registered===true,vat_basis_points:issuer.data?.vat_basis_points??null};
        const client={name:"Client nespecificat",tax_id:"",registration_no:"",billing_address:"",contact_name:"",email:"",phone:"",...buyer?.data};
        let calculated;
        try { calculated=calculateQuote(input,company.vat_registered?company.vat_basis_points??0:0); }
        catch {return new Response("Verifică tarifele, cantitățile și reducerile din ciornă.",{status:422,headers:noCache});}
        bytes=await renderQuotePdf({...input,...calculated,event:input.event||"Eveniment nespecificat",number:"CIORNĂ",issuedAt:new Date().toISOString(),
          client,company,remarks:[input.remarks,input.lines.some(line=>line.amount==null)?"Totalul orientativ exclude pozițiile cu tarif necompletat.":"",
            issuer.data?.vat_registered==null?"Regimul TVA nu este configurat. Totalul este orientativ.":""].filter(Boolean).join("\n")},true);
      }
    } else {
      const document = await access.db.rpc("business_quote_pdf", { p_id: id });
      if (document.error) return new Response(null, { status: 503, headers: noCache });
      if (!document.data) return new Response(null, { status: 404, headers: noCache });
      bytes = Buffer.from(document.data.base64, "base64");
      if (createHash("sha256").update(bytes).digest("hex") !== document.data.sha256) {
        return new Response(null, { status: 500, headers: noCache });
      }
      name = `ANDYmedia-oferta-${document.data.name.replace(/[^0-9-]/g, "-")}.pdf`;
    }
    return new Response(new Uint8Array(bytes), { headers: {
      ...noCache, "Content-Type": "application/pdf", "Content-Length": String(bytes.length),
      "Content-Disposition": `${isPreview || new URL(request.url).searchParams.has("inline") ? "inline" : "attachment"}; filename="${name}"`,
    } });
  } catch {
    return new Response("PDF-ul nu a putut fi generat.", { status: 503, headers: noCache });
  }
}
