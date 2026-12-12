create function public.business_event_resource(p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  project_id uuid:=nullif(p_data->>'project','')::uuid;
  person uuid:=nullif(p_data->>'person','')::uuid;
  vehicle uuid:=nullif(p_data->>'vehicle','')::uuid;
  previous_id uuid:=nullif(p_data->>'replace','')::uuid;
  event business_private.projects%rowtype;
  previous business_private.crew_assignments%rowtype;
  day_value date;
  local_start text;
  duration integer;
  result jsonb;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  select * into strict event from business_private.projects where id=project_id and status in ('planned','confirmed') for update;
  if previous_id is not null then
    select * into strict previous from business_private.crew_assignments
      where id=previous_id and crew_assignments.project_id=event.id and status not in ('cancelled','declined','completed') for update;
    if p_data->>'operation'='remove' then
      return public.business_staff('respond',jsonb_build_object('id',previous_id,'status','cancelled'));
    end if;
  end if;
  day_value:=coalesce(event.event_day,(event.starts at time zone 'Europe/Bucharest')::date);
  if day_value is null then raise invalid_parameter_value; end if;
  if previous.id is not null then
    local_start:=to_char(previous.starts at time zone 'Europe/Bucharest','YYYY-MM-DD"T"HH24:MI');
    duration:=extract(epoch from (previous.ends-previous.starts))/60;
  elsif event.starts is not null and event.ends is not null then
    local_start:=to_char(event.starts at time zone 'Europe/Bucharest','YYYY-MM-DD"T"HH24:MI');
    duration:=extract(epoch from (event.ends-event.starts))/60;
  else
    local_start:=day_value::text||'T00:00';
    duration:=extract(epoch from (((day_value+1)::timestamp at time zone 'Europe/Bucharest')-
      (day_value::timestamp at time zone 'Europe/Bucharest')))/60;
  end if;
  if p_data->>'operation'='trip' then
    return public.business_staff('trip',jsonb_build_object('project',project_id,'vehicle',vehicle,'person',person,'starts',local_start,'minutes',duration));
  end if;
  if p_data->>'operation'<>'assign' then raise invalid_parameter_value; end if;
  if person is null and nullif(trim(p_data->>'name'),'') is not null then
    person:=(public.business_staff('person',jsonb_build_object('name',trim(p_data->>'name'),'access','inactive',
      'contact',coalesce(p_data->>'phone',''),'specialties','[]'::jsonb))->>'id')::uuid;
  end if;
  if person is null then raise invalid_parameter_value; end if;
  if exists(select from business_private.crew_assignments a where a.project_id=event.id and a.person_id=person
    and a.status not in ('cancelled','declined') and a.id is distinct from previous_id) then
    raise exception 'Person already assigned' using errcode='23514';
  end if;
  result:=public.business_staff('assign',jsonb_build_object('project',project_id,'person',person,
    'vehicle',coalesce(vehicle,previous.vehicle_id),'duty',coalesce(nullif(trim(p_data->>'duty'),''),previous.duty,'Tehnician'),
    'instructions',coalesce(previous.instructions,''),'fee',coalesce(nullif(p_data->>'fee','')::bigint,previous.fee),
    'starts',local_start,'minutes',duration));
  if previous.id is not null then
    perform public.business_staff('respond',jsonb_build_object('id',previous_id,'status','cancelled'));
  end if;
  return result;
end $$;
revoke all on function public.business_event_resource(jsonb) from public,anon,authenticated;
grant execute on function public.business_event_resource(jsonb) to authenticated;

create function public.business_container_replace(p_id uuid,p_units uuid[]) returns uuid
language plpgsql security definer set search_path='' as $$
declare entry uuid;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  perform 1 from business_private.logistics_containers where id=p_id for update;
  if not found or p_units is null or cardinality(p_units)>500 or array_position(p_units,null) is not null then
    raise invalid_parameter_value;
  end if;
  for entry in select m.unit_id from business_private.logistics_members m
      where m.container_id=p_id and not m.unit_id=any(p_units) order by m.unit_id
  loop
    perform public.business_logistics('move',jsonb_build_object('unit',entry,'id',''));
  end loop;
  for entry in select distinct unit from unnest(p_units) as x(unit) order by unit
  loop
    perform public.business_logistics('move',jsonb_build_object('unit',entry,'id',p_id));
  end loop;
  return p_id;
end $$;
revoke all on function public.business_container_replace(uuid,uuid[]) from public,anon,authenticated;
grant execute on function public.business_container_replace(uuid,uuid[]) to authenticated;
