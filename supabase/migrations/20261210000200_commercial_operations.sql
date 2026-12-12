begin;

create view public.business_latest_rates with (security_invoker = true) as
  select distinct on (inventory_id, service_id) *
  from public.business_rates
  order by inventory_id, service_id, created_at desc, id desc;
revoke all on table public.business_latest_rates from public, anon, authenticated;
grant select on table public.business_latest_rates to authenticated;

create function public.business_sync_inventory(
  p_source text, p_observed_at timestamptz, p_items jsonb, p_allow_empty boolean default false
) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  state business_private.sync_state%rowtype;
  affected integer;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  if p_source is null or p_source !~ '^[a-z0-9]+/[a-z0-9_-]+$'
    or p_observed_at is null or p_observed_at > clock_timestamp() + interval '2 minutes'
    or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Invalid inventory snapshot' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) > 5000 or
    (jsonb_array_length(p_items) = 0 and p_allow_empty is distinct from true) then
    raise exception 'Inventory snapshot size requires review' using errcode = '22023';
  end if;

  select * into strict state from business_private.sync_state for update;
  if state.source is not null and state.source <> p_source then
    raise exception 'Inventory source mismatch' using errcode = '23514';
  end if;
  if state.observed_at >= p_observed_at then return 0; end if;

  if exists (
    select 1 from jsonb_to_recordset(p_items) as x(sanity_id text, inventory_number integer, source_updated_at timestamptz)
    left join public.business_inventory i on i.sanity_id = x.sanity_id
    where x.sanity_id is null or x.source_updated_at is null or
      (i.sanity_id is not null and i.inventory_number is distinct from x.inventory_number)
  ) then
    raise exception 'Inventory identity or revision mismatch' using errcode = '23514';
  end if;

  insert into public.business_inventory
    (sanity_id, inventory_number, title, category, stock_quantity, stock_unit, archived, source_updated_at)
  select sanity_id, inventory_number, title, category, stock_quantity, stock_unit, archived, source_updated_at
  from jsonb_to_recordset(p_items) as x(
    sanity_id text, inventory_number integer, title text, category text, stock_quantity numeric,
    stock_unit text, archived boolean, source_updated_at timestamptz
  )
  on conflict (sanity_id) do update set
    title = excluded.title, category = excluded.category, stock_quantity = excluded.stock_quantity,
    stock_unit = excluded.stock_unit, archived = excluded.archived, source_updated_at = excluded.source_updated_at,
    updated_at = clock_timestamp()
  where (public.business_inventory.source_updated_at < excluded.source_updated_at
    or (public.business_inventory.source_updated_at = excluded.source_updated_at
      and public.business_inventory.archived is distinct from excluded.archived));
  get diagnostics affected = row_count;

  with archived_now as (
    update public.business_inventory i set archived = true, updated_at = clock_timestamp()
    where i.sanity_id is not null and not i.archived and not exists (
      select 1 from jsonb_array_elements(p_items) item where item->>'sanity_id' = i.sanity_id
    ) returning 1
  ) select affected + count(*) into affected from archived_now;

  update business_private.sync_state set source = p_source, observed_at = p_observed_at;
  if affected > 0 then
    insert into public.business_audit(actor_id, action, entity) values (auth.uid(), 'sync', 'inventory');
  end if;
  return affected;
end;
$$;

create function business_private.lock_rate_target(p_inventory_id uuid, p_service_id uuid) returns void
language plpgsql set search_path = ''
as $$
begin
  if num_nonnulls(p_inventory_id, p_service_id) <> 1 then
    raise exception 'Invalid rate target' using errcode = '22023';
  end if;
  if p_inventory_id is not null then
    perform 1 from public.business_inventory where id = p_inventory_id and not archived for update;
  else
    perform 1 from public.business_services where id = p_service_id and not archived for update;
  end if;
  if not found then raise exception 'Unavailable rate target' using errcode = '23514'; end if;
end;
$$;

create function public.business_save_rate(
  p_inventory_id uuid, p_service_id uuid, p_previous_id uuid,
  p_amount_bani integer, p_unit text, p_conversion numeric, p_minutes integer,
  p_conditions text, p_activate boolean
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  previous_id uuid;
  rate_id uuid;
  instant timestamptz;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  if p_conversion is distinct from round(p_conversion, 3) then
    raise exception 'Unsupported billing precision' using errcode = '22023';
  end if;
  perform business_private.lock_rate_target(p_inventory_id, p_service_id);
  select id into previous_id from public.business_rates
    where inventory_id is not distinct from p_inventory_id and service_id is not distinct from p_service_id
    order by created_at desc, id desc limit 1;
  if previous_id is distinct from p_previous_id then
    raise exception 'Rate changed since it was opened' using errcode = '40001';
  end if;
  instant := clock_timestamp();
  if p_activate then
    update public.business_rates set status = 'retired', valid_to = instant
    where status = 'active' and inventory_id is not distinct from p_inventory_id and service_id is not distinct from p_service_id;
  end if;
  insert into public.business_rates (inventory_id, service_id, amount_bani, billing_unit,
    units_per_billing, duration_minutes, conditions, status, valid_from, replaces_id, created_by)
  values (p_inventory_id, p_service_id, p_amount_bani, p_unit, p_conversion, p_minutes, p_conditions,
    case when p_activate then 'active' else 'draft' end, case when p_activate then instant end, previous_id, auth.uid())
  returning id into rate_id;
  insert into public.business_audit(actor_id, action, entity, entity_id)
  values (auth.uid(), case when p_activate then 'activate_rate' else 'draft_rate' end, 'rate', rate_id::text);
  return rate_id;
end;
$$;

create function public.business_bulk_rates(p_ids uuid[], p_basis_points integer, p_rounding_bani integer)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  base_rate public.business_rates%rowtype;
  latest_rate public.business_rates%rowtype;
  adjusted integer;
  processed integer := 0;
  rate_id uuid;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  if coalesce(cardinality(p_ids), 0) not between 1 and 500
    or p_basis_points is null or p_basis_points not between -10000 and 100000
    or p_rounding_bani is null or p_rounding_bani not in (1, 100, 500, 1000) then
    raise exception 'Invalid bulk adjustment' using errcode = '22023';
  end if;

  -- Acquire target locks in one order so overlapping batches serialize safely.
  for base_rate in select * from public.business_rates where id = any(p_ids)
    order by inventory_id nulls last, service_id, id
  loop
    perform business_private.lock_rate_target(base_rate.inventory_id, base_rate.service_id);
    select * into strict base_rate from public.business_rates where id = base_rate.id;
    if base_rate.status <> 'active' then
      raise exception 'Active rate changed since the preview' using errcode = '40001';
    end if;
    select * into latest_rate from public.business_rates
      where inventory_id is not distinct from base_rate.inventory_id and service_id is not distinct from base_rate.service_id
      order by created_at desc, id desc limit 1;
    adjusted := (round(base_rate.amount_bani::numeric * (10000 + p_basis_points)
      / (10000 * p_rounding_bani)) * p_rounding_bani)::integer;
    processed := processed + 1;
    if latest_rate.status = 'draft' and latest_rate.replaces_id = base_rate.id
      and latest_rate.amount_bani = adjusted and latest_rate.billing_unit = base_rate.billing_unit
      and latest_rate.units_per_billing = base_rate.units_per_billing
      and latest_rate.duration_minutes is not distinct from base_rate.duration_minutes
      and latest_rate.conditions = base_rate.conditions then
      continue;
    end if;
    insert into public.business_rates (inventory_id, service_id, amount_bani, billing_unit, units_per_billing,
      duration_minutes, conditions, status, replaces_id, created_by)
    values (base_rate.inventory_id, base_rate.service_id, adjusted, base_rate.billing_unit, base_rate.units_per_billing,
      base_rate.duration_minutes, base_rate.conditions, 'draft', base_rate.id, auth.uid())
    returning id into rate_id;
    insert into public.business_audit(actor_id, action, entity, entity_id)
    values (auth.uid(), 'bulk_draft_rate', 'rate', rate_id::text);
  end loop;
  if processed <> cardinality(p_ids) then
    raise exception 'Missing or duplicate rate references' using errcode = '22023';
  end if;
  return processed;
end;
$$;

revoke all on function business_private.lock_rate_target(uuid,uuid) from public, anon, authenticated;
revoke all on function public.business_sync_inventory(text,timestamptz,jsonb,boolean) from public, anon, authenticated;
revoke all on function public.business_save_rate(uuid,uuid,uuid,integer,text,numeric,integer,text,boolean) from public, anon, authenticated;
revoke all on function public.business_bulk_rates(uuid[],integer,integer) from public, anon, authenticated;
grant execute on function public.business_sync_inventory(text,timestamptz,jsonb,boolean) to authenticated;
grant execute on function public.business_save_rate(uuid,uuid,uuid,integer,text,numeric,integer,text,boolean) to authenticated;
grant execute on function public.business_bulk_rates(uuid[],integer,integer) to authenticated;

commit;
