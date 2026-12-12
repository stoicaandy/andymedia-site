import { businessClient } from "@/lib/business/server";

export async function POST(request:Request) {
  const origin=URL.parse(request.headers.get("origin")??"");
  if (!origin || origin.host!==request.headers.get("host") || request.headers.get("sec-fetch-site")==="cross-site") {
    return new Response(null,{status:403});
  }
  const db=await businessClient(true);
  await db?.auth.signOut({scope:"local"});
  return new Response(null,{status:303,headers:{Location:"/gestiune/autentificare",
    "Cache-Control":"private, no-store","Clear-Site-Data":'"cache"'}});
}