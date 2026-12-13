create table business_private.custody (
  id uuid primary key default gen_random_uuid(),
  person uuid not null references business_private.crew(id),
  unit uuid references business_private.equipment_units(id),
  vehicle uuid references business_private.fleet(id),
  issued_at timestamptz not null default now(),
  issued_by uuid not null default auth.uid(),
  returned_at timestamptz,
  returned_by uuid,
  check (num_nonnulls(unit, vehicle) = 1),
  check ((returned_at is null) = (returned_by is null))
);
create unique index custody_open_unit on business_private.custody(unit) where returned_at is null;
create unique index custody_open_vehicle on business_private.custody(vehicle) where returned_at is null;
alter table business_private.custody enable row level security;
revoke all on business_private.custody from public, anon, authenticated;

create function public.business_custody(p_operation text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  target uuid;
  recipient uuid;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  if p_operation='list' then
    return coalesce((select jsonb_agg(to_jsonb(c) - 'issued_by' - 'returned_by' order by issued_at desc)
      from business_private.custody c),'[]'::jsonb);
  end if;
  target := (p_data->>'id')::uuid;
  if p_operation='return' then
    update business_private.custody set returned_at=now(), returned_by=auth.uid()
      where id=target and returned_at is null;
    if not found then raise invalid_parameter_value; end if;
  elsif p_operation in ('unit','vehicle') then
    recipient := (p_data->>'person')::uuid;
    perform 1 from business_private.crew where id=recipient and access<>'suspended' for update;
    if not found then raise invalid_parameter_value; end if;
    if p_operation='unit' then
      perform 1 from business_private.equipment_units u join public.business_inventory i on i.id=u.inventory_id
        where u.id=target and u.technical='ready' and not i.archived for update;
      if not found then raise invalid_parameter_value; end if;
      insert into business_private.custody(person,unit) values(recipient,target);
    else
      perform 1 from business_private.fleet where id=target and technical='ready' for update;
      if not found then raise invalid_parameter_value; end if;
      insert into business_private.custody(person,vehicle) values(recipient,target);
    end if;
  else
    raise invalid_parameter_value;
  end if;
  return '[]'::jsonb;
end;
$$;
revoke all on function public.business_custody(text,jsonb) from public,anon,authenticated;
grant execute on function public.business_custody(text,jsonb) to authenticated;
