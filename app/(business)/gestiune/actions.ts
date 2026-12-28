"use server";

import { redirect } from "next/navigation";
import { businessClient, requireBusinessAdmin } from "@/lib/business/server";
import { billingUnits, type BillingUnit } from "@/lib/business/database";
import { parseDecimal, roundingOptions } from "@/lib/business/money";
import { parseDuration } from "@/lib/business/duration";
import { readInventorySnapshot } from "@/lib/business/inventory";

const base = "/gestiune";
const login = `${base}/autentificare`;
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
class InvalidInput extends Error {}

export async function setModelRetirement(form:FormData) {
  const db=await requireBusinessAdmin(true);
  const id=String(form.get("id")??"");
  const status=String(form.get("status")??"");
  const path=base+"?sectiune=inventar&stare=";
  if (!uuid.test(id)||!["retire","restore"].includes(status)) redirect(path+"invalid");
  const result=await db.rpc("business_retire_model",{p_id:id,p_retired:status==="retire"});
  redirect(path+(result.error?"eroare":"salvat"));
}

function text(data: FormData, key: string, length: number, required = false) {
  const entry = data.get(key);
  const value = typeof entry === "string" ? entry.trim() : "";
  if (value.length > length || (required && !value)) throw new InvalidInput();
  return value;
}

function identifier(data: FormData, key: string) {
  const value = text(data, key, 36);
  if (value && !uuid.test(value)) throw new InvalidInput();
  return value || null;
}

function emailAddress(data: FormData, required = false) {
  const email = text(data, "email", 254, required);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new InvalidInput();
  return email.toLowerCase();
}

function decimal(data: FormData, key: string, precision: number, max: number, signed = false) {
  const value = parseDecimal(text(data, key, 20, true), precision, max, signed);
  if (value == null) throw new InvalidInput();
  return value;
}

async function change(section: string, operation: (db: Awaited<ReturnType<typeof requireBusinessAdmin>>) => Promise<{ error: { code?: string } | null }>, position?: FormDataEntryValue | null) {
  const db = await requireBusinessAdmin(true);
  let state = "salvat";
  try {
    const { error } = await operation(db);
    if (error) state = ["40001", "23505", "23514"].includes(error.code ?? "") ? "conflict" : "eroare";
  } catch (error) {
    state = error instanceof InvalidInput ? "invalid" : "eroare";
  }
  const selection = typeof position === "string" && uuid.test(position) ? `&pozitie=${position}` : "";
  redirect(`${base}?sectiune=${section}${selection}&stare=${state}`);
}

export async function signIn(data: FormData) {
  const unit = String(data.get("unitate") ?? "");
  const unitId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(unit) ? unit : "";
  const retry = `${login}?stare=invalid${unitId ? "&unitate=" + unitId : ""}`;
  const db = await businessClient(true);
  if (!db) redirect(login);
  let email: string;
  const password = data.get("password");
  try { email = emailAddress(data, true); } catch { redirect(retry); }
  if (typeof password !== "string" || password.length < 1 || password.length > 128) redirect(retry);
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) redirect(retry);
  const access = await db.rpc("business_is_admin");
  if (access.data !== true || access.error) {
    const staff=await db.rpc("business_staff",{p_operation:"self",p_data:{}});
    if (staff.data?.active) redirect(unitId?"/gestiune/program?qr="+unitId:"/gestiune/program");
    await db.auth.signOut({ scope: "local" });
    redirect(`${login}?stare=acces`);
  }
  redirect(unitId ? `/gestiune/u/${unitId}` : base);
}

export async function retryIntake(form:FormData){
  await change("inventar",async db=>{
    const id=String(form.get("id")??"");
    const result=await db.rpc("business_equipment_apply_intake",{p_sanity_id:id});
    return {error:result.error??(!result.data?{code:"40001"}:null)};
  });
}

export async function syncInventory(data: FormData) {
  await change("inventar", async (db) => {
    const snapshot=await readInventorySnapshot().catch(()=>null);
    const result=await db.rpc("business_sync_review",{p_data:snapshot?{...snapshot,mode:"apply",
      fingerprint:data.get("fingerprint"),verified:data.has("verified")}:{mode:"failed"}});
    return {error:result.error??(result.data?.issue?{code:"40001"}:null)};
  });
}

export async function saveService(data: FormData) {
  await change("servicii", async (db) => {
    const id = identifier(data, "id");
    const values = { name: text(data, "name", 150, true), notes: text(data, "notes", 2000), archived: data.get("archived") === "on" };
    if (id) return db.from("business_services").update(values).eq("id", id).select("id").single();
    return db.from("business_services").insert(values);
  });
}

export async function saveRate(data: FormData) {
  await change("tarife", async (db) => {
    const inventoryId = identifier(data, "inventory_id");
    const serviceId = identifier(data, "service_id");
    const unit = text(data, "billing_unit", 16) as BillingUnit;
    const minutes = parseDuration(text(data, "durationHours", 4), text(data, "durationMinutes", 2));
    const activation = data.get("operation") === "activate";
    if (Boolean(inventoryId) === Boolean(serviceId) || !billingUnits.includes(unit) ||
      (minutes !== null && (!Number.isSafeInteger(minutes) || minutes < 1)) ||
      (activation && data.get("confirm_activation") !== "on")) throw new InvalidInput();
    if (inventoryId) {
      const model = await db.from("business_inventory").select("asset_kind,asset_rentable").eq("id",inventoryId).single();
      if (!model.data || model.data.asset_kind!=="rental" || !model.data.asset_rentable || (minutes ?? 1440)>1440) throw new InvalidInput();
    }
    const conversion = decimal(data, "conversion", 3, 100000000);
    if (conversion === 0) throw new InvalidInput();
    return db.rpc("business_save_rate", {
      p_inventory_id: inventoryId, p_service_id: serviceId, p_previous_id: identifier(data, "previous_id"),
      p_amount_bani: decimal(data, "amount", 2, 1000000000), p_unit: unit,
      p_conversion: conversion / 1000, p_minutes: minutes ?? (inventoryId ? 1440 : null),
      p_conditions: text(data, "conditions", 2000), p_activate: activation,
    });
  }, data.get("inventory_id") ?? data.get("service_id"));
}

export async function approveProposals(data: FormData) {
  await change("tarife", async db => {
    const ids = data.getAll("proposal").map(String);
    if (!ids.length || ids.length>500 || ids.some(id=>!uuid.test(id)) || data.get("confirm")!=="on") throw new InvalidInput();
    return db.rpc("business_approve_rates",{p_ids:ids});
  });
}

export async function saveBulkRateProposals(data: FormData) {
  await change("tarife", async (db) => {
    const ids = data.getAll("rate_id").filter((id): id is string => typeof id === "string" && uuid.test(id));
    const basisPoints = decimal(data, "percent", 2, 100000, true);
    const rounding = Number(text(data, "rounding", 4, true));
    if (ids.length < 1 || ids.length > 500 || ids.length !== data.getAll("rate_id").length ||
      basisPoints < -10000 || !roundingOptions.some((value) => value === rounding) || data.get("approved_preview") !== "on") throw new InvalidInput();
    return db.rpc("business_bulk_rates", { p_ids: ids, p_basis_points: basisPoints, p_rounding_bani: rounding });
  });
}

export async function saveClient(data: FormData) {
  await change("clienti", async (db) => {
    const id = identifier(data, "id");
    const kind = text(data, "kind", 2, true);
    if (kind !== "PF" && kind !== "PJ") throw new InvalidInput();
    const values = {
      kind, name: text(data, "name", 200, true), tax_id: kind === "PJ" ? text(data, "tax_id", 32) : "",
      registration_no: kind === "PJ" ? text(data, "registration_no", 64) : "",
      billing_address: text(data, "billing_address", 500), contact_name: text(data, "contact_name", 150),
      email: emailAddress(data), phone: text(data, "phone", 40), notes: text(data, "notes", 2000),
      archived: data.get("archived") === "on",
    } as const;
    if (id) return db.from("business_clients").update(values).eq("id", id).select("id").single();
    return db.from("business_clients").insert(values);
  });
}

export async function saveCompany(data: FormData) {
  await change("societate", async (db) => {
    const vat = text(data, "vat_registered", 12, true);
    if (!["pending", "yes", "no"].includes(vat)) throw new InvalidInput();
    const values = {
      singleton: true as const, name: text(data, "name", 200, true), tax_id: text(data, "tax_id", 32),
      registration_no: text(data, "registration_no", 64), billing_address: text(data, "billing_address", 500),
      bank: text(data, "bank", 120), iban: text(data, "iban", 42), email: emailAddress(data),
      phone: text(data, "phone", 40), rental_terms: text(data,"rental_terms",4000), conditions: text(data, "conditions", 4000),
      vat_registered: vat === "pending" ? null : vat === "yes",
      vat_basis_points: vat === "yes" ? decimal(data, "vat_rate", 2, 10000) : null,
    };
    return db.from("business_company").upsert(values, { onConflict: "singleton" });
  });
}

export async function saveSettings(form: FormData) {
  const section = String(form.get("section"));
  if (!["comercial","numerotare","utilizatori"].includes(section)) throw new InvalidInput();
  await change(section, async db => {
    const revision = String(form.get("revision"));
    const days = String(form.get("days") ?? "").trim();
    const prefix = String(form.get("prefix") ?? "").trim().toUpperCase();
    if (section==="utilizatori") {
      const id=String(form.get("id"));
      if (!uuid.test(id) || form.get("confirm")!=="on") throw new InvalidInput();
      return db.rpc("business_settings",{p_data:{operation:"toggle",id,active:form.get("active")==="true"}});
    }
    if (!/^\d+$/.test(revision) || !/^[A-Z0-9]{0,10}$/.test(prefix) ||
      (days && (!/^\d{1,3}$/.test(days) || +days<1 || +days>365))) throw new InvalidInput();
    return db.rpc("business_settings",{p_data:{operation:section,revision,days,prefix}});
  });
}
