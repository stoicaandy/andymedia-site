create table business_private.technical_lots (
  id uuid primary key references business_private.logistics_acquisitions(id),
  label text not null check(length(trim(label)) between 1 and 150),
  color text not null default '#D4AF37' check(color ~ '^#[a-fA-F0-9]{6}$'),
  maker text not null default '',
  factory_batch text not null default '',
  specs jsonb not null default '{}',
  notes text not null default ''
);
create table business_private.lot_compatibility (
  first_id uuid not null references business_private.technical_lots(id),
  second_id uuid not null references business_private.technical_lots(id),
  status text not null check(status in ('compatible','incompatible','unchecked','conditional')),
  notes text not null default '',
  primary key(first_id,second_id),
  check(first_id<second_id)
);
create table business_private.led_plans (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references business_private.projects(id),
  group_id uuid not null references business_private.logistics_groups(id),
  snapshot jsonb not null,
  approved_exception text,
  actor uuid references auth.users(id),
  created_at timestamptz not null default now()
);
alter table business_private.technical_lots enable row level security;
alter table business_private.lot_compatibility enable row level security;
alter table business_private.led_plans enable row level security;

create function public.business_technical_lots(p_operation text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  target uuid:=nullif(p_data->>'id','')::uuid;
  partner uuid:=nullif(p_data->>'partner','')::uuid;
  project uuid:=nullif(p_data->>'project','')::uuid;
  group_id uuid;
  requested uuid[];
  included uuid[];
  first_spec jsonb;
  reason text:=nullif(trim(p_data->>'exception'),'');
  width_mm integer;
  height_mm integer;
  columns_count integer;
  rows_count integer;
  begins_at timestamptz;
  ends_at timestamptz;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  if p_operation='list' then
    return jsonb_build_object(
      'lots',coalesce((select jsonb_agg(to_jsonb(l) || jsonb_build_object('model',i.title,'acquisition',a.details - array['cost','rate','photo','gallery'])
        order by i.title,l.label) from business_private.technical_lots l join business_private.logistics_acquisitions a on a.id=l.id
        join public.business_inventory i on i.id=a.model_id),'[]'::jsonb),
      'acquisitions',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'label',i.title)) from business_private.logistics_acquisitions a
        join public.business_inventory i on i.id=a.model_id),'[]'::jsonb),
      'pairs',coalesce((select jsonb_agg(to_jsonb(c)) from business_private.lot_compatibility c),'[]'::jsonb),
      'plans',coalesce((select jsonb_agg(to_jsonb(p) order by p.created_at desc) from business_private.led_plans p),'[]'::jsonb));
  end if;
  if p_operation='availability' then
    begins_at:=(p_data->>'starts')::timestamp at time zone 'Europe/Bucharest';
    ends_at:=begins_at + make_interval(mins=>(p_data->>'minutes')::integer);
    if begins_at is null or ends_at is null or ends_at<=begins_at then raise invalid_parameter_value; end if;
    return jsonb_build_object('cabinets',coalesce((
      select jsonb_agg(jsonb_build_object('id',u.id,'lot',u.acquisition_id,'container',m.container_id) order by u.unit_number)
      from business_private.equipment_units u join business_private.technical_lots l on l.id=u.acquisition_id
      join public.business_inventory i on i.id=u.inventory_id
      left join business_private.logistics_members m on m.unit_id=u.id
      left join business_private.logistics_containers c on c.id=m.container_id
      where not i.archived and coalesce((to_jsonb(i)->>'asset_reservable')::boolean,true)
        and u.technical='ready' and (c.id is null or c.technical='ready')
        and not exists(select 1 from business_private.unit_events e
          join business_private.project_reservations r on r.id=e.reservation_id join business_private.projects p on p.id=r.project_id
          where e.unit_id=u.id and e.kind='assigned' and p.status<>'cancelled' and r.starts<ends_at and r.ends>begins_at)
    ),'[]'::jsonb));
  end if;
  if p_operation='save' then
    if length(coalesce(p_data->>'notes',''))>4000 or length(coalesce(p_data->>'maker',''))>150 or
      length(coalesce(p_data->>'factory',''))>150 or jsonb_typeof(p_data->'specs') is distinct from 'object' or
      pg_column_size(p_data->'specs')>12000 then raise invalid_parameter_value; end if;
    insert into business_private.technical_lots(id,label,color,maker,factory_batch,specs,notes)
      values(target,p_data->>'label',p_data->>'color',p_data->>'maker',p_data->>'factory',p_data->'specs',p_data->>'notes')
    on conflict(id) do update set label=excluded.label,color=excluded.color,maker=excluded.maker,
      factory_batch=excluded.factory_batch,specs=excluded.specs,notes=excluded.notes;
  elsif p_operation='pair' then
    if target=partner or length(coalesce(p_data->>'notes',''))>2000 then raise invalid_parameter_value; end if;
    insert into business_private.lot_compatibility(first_id,second_id,status,notes)
      values(least(target,partner),greatest(target,partner),p_data->>'status',coalesce(p_data->>'notes',''))
    on conflict(first_id,second_id) do update set status=excluded.status,notes=excluded.notes;
  elsif p_operation='reserve' then
    select array_agg(distinct value::uuid) into requested from jsonb_array_elements_text(p_data->'units');
    select array_agg(distinct u.acquisition_id) into included from business_private.equipment_units u where u.id=any(requested);
    if requested is null or cardinality(requested)>500 or included is null or array_position(included,null) is not null or
      (select count(*) from business_private.equipment_units u where u.id=any(requested))<>cardinality(requested) or
      (select count(*) from business_private.technical_lots l where l.id=any(included))<>cardinality(included)
      then raise invalid_parameter_value; end if;
    select l.specs into first_spec from business_private.technical_lots l where l.id=included[1];
    if exists(select 1 from business_private.technical_lots l where l.id=any(included) and (
      l.specs->>'width' is distinct from first_spec->>'width' or l.specs->>'height' is distinct from first_spec->>'height' or
      l.specs->>'pixelsX' is distinct from first_spec->>'pixelsX' or l.specs->>'pixelsY' is distinct from first_spec->>'pixelsY'))
      then raise exception 'Cabinet geometry does not match' using errcode='23514'; end if;
    if exists(select 1 from unnest(included) a(id) cross join unnest(included) b(id)
      left join business_private.lot_compatibility c on c.first_id=a.id and c.second_id=b.id
      where a.id<b.id and c.status is distinct from 'compatible')
      and (reason is null or length(reason) not between 5 and 2000) then
      raise exception 'Lot compatibility requires an explicit exception' using errcode='23514';
    end if;
    columns_count:=(p_data->>'columns')::integer;
    rows_count:=(p_data->>'rows')::integer;
    width_mm:=(first_spec->>'width')::integer;
    height_mm:=(first_spec->>'height')::integer;
    begins_at:=(p_data->>'starts')::timestamp at time zone 'Europe/Bucharest';
    ends_at:=begins_at + make_interval(mins=>(p_data->>'minutes')::integer);
    if coalesce(columns_count,0) not between 1 and 500 or coalesce(rows_count,0) not between 1 and 500 or
      columns_count*rows_count<>cardinality(requested) or coalesce(width_mm,0)<1 or coalesce(height_mm,0)<1 or
      (coalesce((p_data->>'rotated')::boolean,false) and exists(select 1 from business_private.technical_lots l where l.id=any(included)
        and l.specs->>'rotate' is distinct from 'true')) then raise invalid_parameter_value; end if;
    -- Stage-specific plans start from unassigned physical cabinets; the regular reservation RPC enforces model capacity.
    if exists(select 1 from business_private.unit_events e
      join business_private.project_reservations r on r.id=e.reservation_id
      join business_private.projects p on p.id=r.project_id
      where e.unit_id=any(requested) and e.kind='assigned' and p.status<>'cancelled' and r.starts<ends_at and r.ends>begins_at)
      then raise exception 'Cabinet already reserved' using errcode='23514'; end if;
    group_id:=(public.business_logistics('group',jsonb_build_object('label','Configurație LED','units',to_jsonb(requested)))->>'id')::uuid;
    perform public.business_logistics('reserve',jsonb_build_object('id',group_id,'project',project,'starts',p_data->>'starts','minutes',p_data->>'minutes'));
    insert into business_private.led_plans(project_id,group_id,snapshot,approved_exception,actor)
      values(project,group_id,p_data || jsonb_build_object('lots',included,'specs',first_spec),reason,auth.uid())
      returning id into target;
  else raise invalid_parameter_value;
  end if;
  return jsonb_build_object('id',target);
end;
$$;
revoke all on function public.business_technical_lots(text,jsonb) from public,anon,authenticated;
grant execute on function public.business_technical_lots(text,jsonb) to authenticated;
