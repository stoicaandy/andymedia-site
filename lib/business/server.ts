import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { businessConfig, makeBusinessClient } from "./supabase";

export async function businessClient(writeCookies = false) {
  const config = businessConfig();
  if (!config) return null;
  const jar = await cookies();
  return makeBusinessClient(config, {
    getAll: () => jar.getAll(),
    setAll: (values) => {
      if (writeCookies) for (const { name, value, options } of values) jar.set(name, value, options);
    },
  });
}

export async function businessAccess(writeCookies = false) {
  const db = await businessClient(writeCookies);
  if (!db) return { db: null, status: 401 as const };
  const { data: identity, error } = await db.auth.getClaims();
  if (error || !identity?.claims.sub) return { db: null, status: 401 as const };
  const role = await db.rpc("business_is_admin");
  if (role.error || role.data !== true) return { db: null, status: 403 as const };
  return { db, status: 200 as const };
}

export async function requireBusinessAdmin(writeCookies = false) {
  const { db, status } = await businessAccess(writeCookies);
  if (status === 403) {
    const client = await businessClient(writeCookies);
    const role = await client?.rpc("business_staff", { p_operation: "self", p_data: {} });
    if (role?.data?.active === true) redirect("/gestiune/program");
  }
  if (!db) redirect(status === 403 ? "/gestiune/autentificare?stare=acces" : "/gestiune/autentificare");
  return db;
}
