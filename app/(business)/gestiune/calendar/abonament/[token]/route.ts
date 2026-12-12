import { businessClient } from "@/lib/business/server";
import type { CalendarFeedEvent } from "@/lib/business/staff";

export const dynamic="force-dynamic";
const safe=(value:string)=>value.replace(/\\/g,"\\\\").replace(/\r?\n/g,"\\n").replace(/\r/g,"").replace(/;/g,"\\;").replace(/,/g,"\\,");
const stamp=(time:string|Date)=>new Date(time).toISOString().replace(/[-:]|\.\d{3}/g,"");
function fold(line:string) {
  const rows:string[]=[];
  let current="",length=0;
  for(const char of line) {
    const bytes=Buffer.byteLength(char);
    if (length+bytes>75) {rows.push(current);current=" ";length=1;}
    current+=char;
    length+=bytes;
  }
  return [...rows,current].join("\r\n");
}
function content(events:CalendarFeedEvent[]) {
  const encoded=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//ANDYmedia//ANDYmedia PRO//RO","CALSCALE:GREGORIAN","METHOD:PUBLISH","X-WR-TIMEZONE:Europe/Bucharest"];
  const issued=stamp(new Date());
  for(const event of events) {
    if (!event.starts&&!event.day) continue;
    encoded.push("BEGIN:VEVENT","UID:"+event.id+"@andymedia.ro","DTSTAMP:"+issued,
      event.starts?"DTSTART:"+stamp(event.starts):"DTSTART;VALUE=DATE:"+event.day!.replace(/-/g,""));
    if (event.ends) encoded.push("DTEND:"+stamp(event.ends));
    encoded.push("SUMMARY:"+safe(event.title),"LOCATION:"+safe(event.location),
      "STATUS:"+(event.status==="cancelled"?"CANCELLED":["confirmed","completed"].includes(event.status)?"CONFIRMED":"TENTATIVE"),"END:VEVENT");
  }
  return [...encoded,"END:VCALENDAR"].map(fold).join("\r\n")+"\r\n";
}
export async function GET(_request:Request,{params}:{params:Promise<{token:string}>}) {
  const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"};
  const {token}=await params;
  if (!/^[a-f0-9]{64}$/.test(token)) return new Response(null,{status:404,headers});
  const db=await businessClient();
  const result=await db?.rpc("business_calendar_feed",{p_token:token});
  if (!result?.data) return new Response(null,{status:404,headers});
  return new Response(content(result.data),{headers:{...headers,"Content-Type":"text/calendar; charset=utf-8"}});
}
