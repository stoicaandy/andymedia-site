create table business_private.equipment_intake (
  sanity_id text primary key,
  purchase_date date,
  purchase_bani integer check (purchase_bani >= 0),
  units jsonb not null default '[]'::jsonb,
  rate_bani integer check (rate_bani >= 0),
  activate boolean not null default false,
  applied_at timestamptz,
  check (not activate or rate_bani is not null)
);

create table business_private.equipment_units (
  inventory_id uuid not null references public.business_inventory(id),
  unit_number text not null unique,
  serial text unique,
  primary key (inventory_id, unit_number)
);

alter table business_private.equipment_intake enable row level security;
alter table business_private.equipment_units enable row level security;
revoke all on business_private.equipment_intake, business_private.equipment_units from public, anon, authenticated;

create function public.business_equipment_intake(p_sanity_id text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  intake business_private.equipment_intake%rowtype;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  if p_sanity_id !~ '^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,105}$' then raise invalid_parameter_value; end if;
  if p_data is not null then
    if jsonb_typeof(p_data->'units') is distinct from 'array' or jsonb_array_length(p_data->'units') > 500 then
      raise invalid_parameter_value;
    end if;
    insert into business_private.equipment_intake(sanity_id, purchase_date, purchase_bani, units, rate_bani, activate)
      values (p_sanity_id, (p_data->>'purchase_date')::date, (p_data->>'purchase_bani')::integer,
        p_data->'units', (p_data->>'rate_bani')::integer, coalesce((p_data->>'activate')::boolean,false))
    on conflict (sanity_id) do update set purchase_date=excluded.purchase_date, purchase_bani=excluded.purchase_bani,
      units=excluded.units, rate_bani=excluded.rate_bani, activate=excluded.activate, applied_at=null
    where (equipment_intake.purchase_date,equipment_intake.purchase_bani,equipment_intake.units,equipment_intake.rate_bani,equipment_intake.activate)
      is distinct from (excluded.purchase_date,excluded.purchase_bani,excluded.units,excluded.rate_bani,excluded.activate);
  end if;
  select * into intake from business_private.equipment_intake where sanity_id=p_sanity_id;
  return to_jsonb(intake);
end;
$$;

create function public.business_equipment_apply_intake(p_sanity_id text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  intake business_private.equipment_intake%rowtype;
  item public.business_inventory%rowtype;
  previous public.business_rates%rowtype;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  select * into intake from business_private.equipment_intake where sanity_id=p_sanity_id for update;
  if not found or intake.applied_at is not null then return true; end if;
  select * into item from public.business_inventory where sanity_id=p_sanity_id for update;
  if not found then return false; end if;
  if jsonb_array_length(intake.units) > 0 and
    (item.stock_unit <> 'piece' or jsonb_array_length(intake.units) > item.stock_quantity) then raise invalid_parameter_value; end if;

  insert into business_private.equipment_units (inventory_id, unit_number, serial)
    select item.id, btrim(unit.number), nullif(btrim(unit.serial),'')
    from jsonb_to_recordset(intake.units) as unit(number text, serial text)
    where length(btrim(unit.number)) between 1 and 100 and length(coalesce(unit.serial,'')) <= 150
    on conflict (inventory_id,unit_number) do update set serial=excluded.serial;
  if exists (select 1 from jsonb_to_recordset(intake.units) as u(number text, serial text)
    where not exists (select 1 from business_private.equipment_units x where x.inventory_id=item.id and x.unit_number=btrim(u.number))) then
    raise invalid_parameter_value;
  end if;
  if intake.rate_bani is not null then
    select * into previous from public.business_rates where inventory_id=item.id order by created_at desc, id desc limit 1;
    if previous.amount_bani is distinct from intake.rate_bani or previous.status is distinct from
        (case when intake.activate then 'active' else 'draft' end) then
      perform public.business_save_rate(item.id,null,previous.id,intake.rate_bani,
        case item.stock_unit when 'piece' then 'bucată' when 'square-metre' then 'm²' else 'm' end,1,1440,'',intake.activate);
    end if;
  end if;
  update business_private.equipment_intake set applied_at=now(), rate_bani=null, activate=false where sanity_id=p_sanity_id;
  return true;
end;
$$;

revoke all on function public.business_equipment_intake(text,jsonb), public.business_equipment_apply_intake(text) from public, anon, authenticated;
grant execute on function public.business_equipment_intake(text,jsonb), public.business_equipment_apply_intake(text) to authenticated;
