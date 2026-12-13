-- Historical observations are never active rates. Only the import can set provenance.
alter table public.business_rates
  add column historical_2026 boolean not null default false,
  add column unit_review text,
  add constraint historical_draft_only check (not historical_2026 or status='draft');
create unique index business_2026_inventory on public.business_rates(inventory_id) where historical_2026;
create unique index business_2026_service on public.business_rates(service_id) where historical_2026;
create or replace view public.business_latest_rates with (security_invoker = true) as
  select distinct on (inventory_id,service_id) * from public.business_rates
  order by inventory_id,service_id,created_at desc,id desc;
