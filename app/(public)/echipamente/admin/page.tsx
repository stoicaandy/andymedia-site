import { redirect } from "next/navigation";

export const metadata = { robots: { index: false, follow: false } };

export default function EquipmentAdmin() {
  redirect("/admin/structure/echipamente");
}
