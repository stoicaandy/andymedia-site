import { redirect } from "next/navigation";
import { businessAccess, businessClient } from "@/lib/business/server";
import { unitsPath, unitUuid } from "@/lib/business/units";

export const dynamic = "force-dynamic";
export default async function UnitLink({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!unitUuid.test(id)) redirect(unitsPath);
  const auth = await businessAccess();
  if (!auth.db) {
    const client=await businessClient();
    const staff=await client?.rpc("business_staff",{p_operation:"self",p_data:{}});
    if (staff?.data?.active) redirect("/gestiune/program?qr="+id);
    redirect("/gestiune/autentificare?unitate=" + id);
  }
  const {data} = await auth.db.rpc("business_logistics",{p_operation:"lookup",p_data:{id}});
  if (data?.container) redirect("/gestiune/logistica?container="+id);
  redirect(unitsPath + "?id=" + id);
}
