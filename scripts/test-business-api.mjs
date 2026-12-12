import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const origin = new URL(process.env.SUPABASE_TEST_URL ?? "http://127.0.0.1:54321");
const key = process.env.SUPABASE_TEST_PUBLISHABLE_KEY;
if (!["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname) || !key) {
  throw new Error("Folosește numai o instanță Supabase locală și setează SUPABASE_TEST_PUBLISHABLE_KEY.");
}
const tables = ["business_inventory", "business_rates", "business_services", "business_clients", "business_company",
  "business_quotes", "business_quote_lines", "business_audit", "business_latest_rates", "business_quote_presets"];
const quoteId = "10000000-0000-4000-8000-000000000099";

function client() {
  return createClient(origin.href, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

async function login(account) {
  const email = process.env[`SUPABASE_TEST_${account}_EMAIL`];
  const password = process.env[`SUPABASE_TEST_${account}_PASSWORD`];
  if (!email || !password) throw new Error(`Configurează contul local de test ${account}.`);
  const db = client();
  const result = await db.auth.signInWithPassword({ email, password });
  assert.ok(result.data.session && !result.error, `Autentificarea locală ${account} a eșuat.`);
  return db;
}

const denied = ({ status }) => status === 401 || status === 403;
const anon = client();
for (const table of tables) assert.ok(denied(await anon.from(table).select("*")), `Anon are acces sau API-ul nu este disponibil: ${table}`);
assert.ok(denied(await anon.rpc("business_is_admin")));
assert.ok(denied(await anon.rpc("business_bulk_rates", { p_ids: [], p_basis_points: 1300, p_rounding_bani: 500 })));
assert.ok(denied(await anon.rpc("business_quote_pdf", { p_id: quoteId })));

const outsider = await login("OUTSIDER");
const outsiderAccess = await outsider.rpc("business_is_admin");
assert.equal(outsiderAccess.data, false);
for (const table of tables) {
  const result = await outsider.from(table).select("*");
  assert.ok(!result.error, `Citirea autorizată la nivel de tabel trebuie filtrată de RLS: ${table}`);
  assert.deepEqual(result.data, [], `RLS a divulgat date: ${table}`);
}
assert.ok(denied(await outsider.from("business_clients").insert({ kind: "PJ", name: "TEST RLS local" })));
assert.ok(denied(await outsider.rpc("business_bulk_rates", { p_ids: [], p_basis_points: 1300, p_rounding_bani: 500 })));
assert.ok(denied(await outsider.rpc("business_quote_pdf", { p_id: quoteId })));

const admin = await login("ADMIN");
assert.equal((await admin.rpc("business_is_admin")).data, true);
for (const table of tables) assert.equal((await admin.from(table).select("*").limit(1)).error, null, table);
assert.ok(denied(await admin.from("business_rates").insert({})));

await Promise.all([admin.auth.signOut({ scope: "local" }), outsider.auth.signOut({ scope: "local" })]);
console.log("OK · acces direct la Data API pentru anon, cont neautorizat și administrator.");
