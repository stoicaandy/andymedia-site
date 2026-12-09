import { redirect } from "next/navigation";

export const metadata = { robots: { index: false, follow: false } };

export default function NewsAdmin() {
  redirect("/admin/structure/noutati");
}
