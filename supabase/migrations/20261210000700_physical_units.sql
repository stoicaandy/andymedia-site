alter table public.business_inventory add column catalog_quantity numeric(12,3);
update public.business_inventory set catalog_quantity=stock_quantity;

alter table business_private.equipment_units
  add column id uuid not null default gen_random_uuid() unique,
  add column purchase_date date,
  add column purchase_bani integer check(purchase_bani >= 0),
  add column supplier_id uuid references business_private.suppliers(id),
  add column warranty_until date,
  add column technical text not null default 'ready' check(technical in ('ready','fault','maintenance','retired')),
  add column location text not null default '' check(length(location)<=300),
  add column notes text not null default '' check(length(notes)<=2500),
  add column additional boolean not null default false;

create table business_private.unit_events (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references business_private.equipment_units(id),
  reservation_id uuid references business_private.project_reservations(id) on delete set null,
  project_id uuid references business_private.projects(id),
  kind text not null check(kind in ('saved','assigned','loaded','returned','counted','fault','maintenance')),
  detail text not null default '' check(length(detail)<=2500),
  created_at timestamptz not null default now(),
  actor uuid references auth.users(id)
);
create unique index unit_event_reservation on business_private.unit_events(reservation_id,unit_id) where kind='assigned';
create index unit_events_history on business_private.unit_events(unit_id,created_at desc);
alter table business_private.unit_events enable row level security;

create function business_private.unit_adjustment(model uuid) returns numeric
language sql stable set search_path='' as $$
 select coalesce(sum(case when technical='ready' and additional then 1 when technical<>'ready' and not additional then -1 else 0 end),0)
 from business_private.equipment_units where inventory_id=model
$$;

create function business_private.catalog_quantity_change() returns trigger
language plpgsql set search_path='' as $$
begin
  if tg_op='INSERT' then
    new.catalog_quantity := new.stock_quantity;
  elsif new.source_updated_at is distinct from old.source_updated_at
      or (new.archived is distinct from old.archived and new.stock_quantity is distinct from old.stock_quantity) then
    new.catalog_quantity := case when old.sanity_id like 'rapid-%' then old.catalog_quantity else new.stock_quantity end;
    new.stock_quantity := greatest(0,new.catalog_quantity+business_private.unit_adjustment(new.id));
  end if;
  return new;
end;
$$;
create trigger business_catalog_quantity before insert or update on public.business_inventory
  for each row execute function business_private.catalog_quantity_change();

create function public.business_units(p_operation text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  unit business_private.equipment_units%rowtype;
  item public.business_inventory%rowtype;
  booking business_private.project_reservations%rowtype;
  target uuid := nullif(p_data->>'id','')::uuid;
  model uuid;
  project uuid := nullif(p_data->>'project','')::uuid;
  kind text;
  previous_kind text;
  prior_booking_count integer;
  base_count integer;
  additional boolean;
begin
  if not public.business_is_admin() then
    if p_operation not in ('loaded','returned','fault') or not business_private.crew_can_logistics(project) or not exists(
      select 1 from business_private.unit_events e join business_private.project_reservations r on r.id=e.reservation_id
      where e.unit_id=target and e.kind='assigned' and r.project_id=project
    ) then raise insufficient_privilege; end if;
  end if;
  if p_operation='list' then
    return jsonb_build_object('asOf',now(),'units',coalesce((
      select jsonb_agg(to_jsonb(u) || jsonb_build_object('title',i.title) order by u.unit_number)
      from business_private.equipment_units u join public.business_inventory i on i.id=u.inventory_id
    ),'[]'::jsonb));
  end if;
  if p_operation='project' then
    return jsonb_build_object('assignments',coalesce((
      select jsonb_agg(jsonb_build_object('number',u.unit_number,'title',i.title,'status',coalesce((
        select recent.kind from business_private.unit_events recent where recent.unit_id=u.id and recent.project_id=project
          and recent.kind in ('loaded','returned') order by recent.created_at desc,recent.id limit 1
      ),'assigned')) order by u.unit_number)
      from business_private.unit_events e
      join business_private.project_reservations r on r.id=e.reservation_id
      join business_private.equipment_units u on u.id=e.unit_id
      join public.business_inventory i on i.id=u.inventory_id
      where e.project_id=project and e.kind='assigned'
    ),'[]'::jsonb));
  end if;
  if p_operation='read' then
    select * into unit from business_private.equipment_units u where u.id=target or
      (target is null and lower(u.unit_number)=lower(p_data->>'number'));
    if not found then return null; end if;
    return jsonb_build_object('unit',to_jsonb(unit),'events',coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select e.id,e.kind,e.detail,e.created_at,e.project_id from business_private.unit_events e where e.unit_id=unit.id order by e.created_at desc,e.id limit 100
      ) x
    ),'[]'::jsonb));
  end if;
  -- Match the project-to-model lock order used by aggregate reservations.
  if p_operation='assign' then
    perform 1 from business_private.projects where id=project and status in ('planned','confirmed') for update;
    if not found then raise invalid_parameter_value; end if;
  end if;
  if target is not null then
    select inventory_id into model from business_private.equipment_units where id=target;
    if not found then raise invalid_parameter_value; end if;
  else
    model := (p_data->>'model')::uuid;
  end if;
  select * into item from public.business_inventory where id=model and stock_unit='piece' for update;
  if not found then raise invalid_parameter_value; end if;
  if target is not null then select * into strict unit from business_private.equipment_units where id=target for update; end if;

  if p_operation='save' then
    if length(trim(coalesce(p_data->>'number',''))) not between 1 and 75 then raise invalid_parameter_value; end if;
    if target is null then
      additional := coalesce((p_data->>'additional')::boolean,false);
      select count(*) into base_count from business_private.equipment_units u where u.inventory_id=model and not u.additional;
      if item.archived or not coalesce((to_jsonb(item)->>'asset_register')::boolean,true) or
        (not additional and base_count>=item.catalog_quantity) then raise invalid_parameter_value; end if;
      insert into business_private.equipment_units(inventory_id,unit_number,additional)
        values(model,upper(trim(p_data->>'number')),additional) returning id into target;
    elsif trim(p_data->>'number') is distinct from unit.unit_number then
      raise exception 'Inventory number is stable' using errcode='22023';
    end if;
    if p_data->>'technical'<>'ready' and exists (
      select 1 from business_private.unit_events e
      join business_private.project_reservations r on r.id=e.reservation_id
      join business_private.projects p on p.id=r.project_id
      where e.unit_id=target and e.kind='assigned' and r.ends>now() and p.status<>'cancelled'
    ) then raise exception 'Unit has an open reservation' using errcode='23514'; end if;
    update business_private.equipment_units set
      serial=nullif(trim(p_data->>'serial'),''),
      purchase_date=(p_data->>'purchase_date')::date,
      purchase_bani=(p_data->>'purchase_bani')::integer,
      supplier_id=(p_data->>'supplier_id')::uuid,
      warranty_until=(p_data->>'warranty_until')::date,
      technical=p_data->>'technical',
      location=p_data->>'location',
      notes=p_data->>'notes'
      where id=target;
    update public.business_inventory set stock_quantity=greatest(0,catalog_quantity+business_private.unit_adjustment(model)) where id=model;
    kind := 'saved';
  elsif target is null then raise invalid_parameter_value;
  elsif p_operation='assign' then
    if item.archived or unit.technical<>'ready' or not coalesce((to_jsonb(item)->>'asset_reservable')::boolean,true)
      then raise invalid_parameter_value; end if;
    select r.* into booking from business_private.project_reservations r
      where r.id=(p_data->>'reservation')::uuid and r.project_id=project and r.inventory_id=model and r.supplier_id is null and r.ends>now()
      for update;
    if not found then raise invalid_parameter_value; end if;
    if exists (
      select 1 from business_private.unit_events e
      join business_private.project_reservations r on r.id=e.reservation_id
      join business_private.projects p on p.id=r.project_id
      where e.unit_id=target and e.kind='assigned' and p.status<>'cancelled'
        and r.starts<booking.ends and r.ends>booking.starts
    ) then raise exception 'Unit is already reserved' using errcode='23514'; end if;
    select count(*) into prior_booking_count from business_private.unit_events e where e.reservation_id=booking.id and e.kind='assigned';
    if prior_booking_count>=booking.quantity then raise exception 'Reservation quantity exceeded' using errcode='23514'; end if;
    kind := 'assigned';
  elsif p_operation in ('loaded','returned') then
    if p_operation='loaded' and not exists (
      select 1 from business_private.unit_events e
      join business_private.project_reservations r on e.reservation_id=r.id
      join business_private.projects p on e.project_id=p.id
      where e.unit_id=target and e.project_id=project and e.kind='assigned' and p.status<>'cancelled' and r.ends>now()
    ) then raise invalid_parameter_value; end if;
    select e.kind into previous_kind from business_private.unit_events e
      where e.unit_id=target and e.kind in ('loaded','returned') order by e.created_at desc,e.id limit 1;
    if (p_operation='loaded' and (previous_kind='loaded' or unit.technical<>'ready')) or
      (p_operation='returned' and (previous_kind is distinct from 'loaded' or not exists(
        select 1 from business_private.unit_events e where e.unit_id=target and e.project_id=project and e.kind='loaded'
        and e.id=(select last.id from business_private.unit_events last where last.unit_id=target and last.kind in ('loaded','returned') order by last.created_at desc,last.id limit 1)
      ))) then raise invalid_parameter_value; end if;
    kind := p_operation;
  elsif p_operation in ('counted','fault','maintenance') and unit.technical<>'retired' then
    kind := p_operation;
    if kind in ('fault','maintenance') then
      update business_private.equipment_units set technical=kind where id=target;
      update public.business_inventory set stock_quantity=greatest(0,catalog_quantity+business_private.unit_adjustment(model)) where id=model;
    end if;
  else raise invalid_parameter_value;
  end if;
  insert into business_private.unit_events(unit_id,reservation_id,project_id,kind,detail,actor)
    values(target,booking.id,project,kind,coalesce(p_data->>'detail',''),auth.uid());
  return jsonb_build_object('id',target);
end;
$$;
revoke all on function public.business_units(text,jsonb) from public,anon,authenticated;
grant execute on function public.business_units(text,jsonb) to authenticated;
