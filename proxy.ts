import { NextResponse, type NextRequest } from "next/server";
import { businessConfig, makeBusinessClient, sessionCookie } from "./lib/business/supabase";

export async function proxy(request: NextRequest) {
  if(process.env.ANDYMEDIA_STAGE==="isolated"){
    const origin=URL.parse(process.env.ANDYMEDIA_PRO_ORIGIN??"");
    if(!origin||request.headers.get("host")!==origin.host||request.headers.get("x-forwarded-proto")!=="https")
      return new NextResponse(null,{status:403});
  }
  let response = NextResponse.next({ request });
  const target = businessConfig();
  const hasSession = request.cookies.getAll().some(({ name }) => name === sessionCookie || name.startsWith(`${sessionCookie}.`));
  if (target && hasSession) {
    const client = makeBusinessClient(target, {
      getAll: () => request.cookies.getAll(),
      setAll: (values) => {
        for (const { name, value } of values) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of values) response.cookies.set(name, value, options);
      },
    });
    await client.auth.getClaims();
  }
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = { matcher: "/gestiune/:path*" };
