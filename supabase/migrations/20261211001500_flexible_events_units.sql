alter table business_private.projects
  alter column starts drop not null,
  alter column ends drop not null,
  add column event_day date,
  add column phone text not null default '' check(length(phone)<=40);

create function public.business_event_save(p_data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  target uuid:=nullif(p_data->>'id','')::uuid;
  source uuid:=nullif(p_data->>'quote','')::uuid;
  entry business_private.projects%rowtype;
  offer public.business_quotes%rowtype;
  day_value date:=nullif(p_data->>'day','')::date;
  time_value time:=nullif(p_data->>'time','')::time;
  start_value timestamptz;
  name_value text:=nullif(trim(p_data->>'title'),'');
  amount bigint:=nullif(p_data->>'agreed','')::bigint;
  received bigint:=nullif(p_data->>'received','')::bigint;
  old_day date;
  delta interval;
  shift_days integer;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  if source is not null then
    select * into strict offer from public.business_quotes where id=source and status='accepted' for update;
    select id into target from business_private.projects where quote_id=source;
    if found then return target; end if;
    day_value:=offer.event_date;
    name_value:=coalesce(nullif(offer.event_name,''),'Oferta '||offer.issued_number);
    amount:=(offer.issued_document#>>'{totals,gross}')::bigint;
  end if;
  if day_value is not null and time_value is not null then
    start_value:=(day_value+time_value) at time zone 'Europe/Bucharest';
  end if;
  if target is null then
    insert into business_private.projects(quote_id,title,phone,location,event_day,starts,ends,logistics,status,revenue,receivable)
      values(source,name_value,
        coalesce(nullif(offer.draft_options->>'phone',''),offer.issued_document#>>'{client,phone}',p_data->>'phone',''),
        coalesce(offer.event_location,p_data->>'location',''),day_value,start_value,null,coalesce(p_data->>'notes',''),
        case when source is not null then 'confirmed' when p_data->>'completed'='true' then 'completed' else 'planned' end,
        coalesce((offer.issued_document#>>'{totals,net}')::bigint,amount,0),coalesce(amount,0)) returning id into target;
    if received>0 then
      insert into business_private.project_payments(project_id,label,amount) values(target,'Încasare consemnată',received);
    end if;
  else
    select * into strict entry from business_private.projects where id=target for update;
    old_day:=coalesce(entry.event_day,(entry.starts at time zone 'Europe/Bucharest')::date);
    if old_day is distinct from day_value or entry.starts is distinct from start_value then
      if (day_value is null or old_day is null) and (exists(select from business_private.project_reservations where project_id=target)
         or exists(select from business_private.crew_assignments where project_id=target and status not in ('declined','cancelled'))
         or exists(select from business_private.fleet_bookings where project_id=target)
         or exists(select from business_private.project_schedule where project_id=target)) then
        raise exception 'Date required for existing allocations' using errcode='23514';
      end if;
      if old_day is not null and day_value is not null then
        shift_days:=day_value-old_day;
        delta:=coalesce(start_value at time zone 'Europe/Bucharest',day_value::timestamp)
            -coalesce(entry.starts at time zone 'Europe/Bucharest',old_day::timestamp);
        perform i.id from public.business_inventory i where i.id in
          (select inventory_id from business_private.project_reservations where project_id=target) order by i.id for update;
        perform c.id from business_private.crew c where c.id in
          (select person_id from business_private.crew_assignments where project_id=target
           union select driver_id from business_private.fleet_bookings where project_id=target) order by c.id for update;
        perform f.id from business_private.fleet f where f.id in
          (select vehicle_id from business_private.fleet_bookings where project_id=target) order by f.id for update;
        update business_private.project_reservations r set
          starts=((r.starts at time zone 'Europe/Bucharest')+case when (r.starts at time zone 'Europe/Bucharest')::time='00:00' and
             (r.ends at time zone 'Europe/Bucharest')=(r.starts at time zone 'Europe/Bucharest')+interval '1 day'
             then make_interval(days=>shift_days) else delta end) at time zone 'Europe/Bucharest',
          ends=((r.ends at time zone 'Europe/Bucharest')+case when (r.starts at time zone 'Europe/Bucharest')::time='00:00' and
             (r.ends at time zone 'Europe/Bucharest')=(r.starts at time zone 'Europe/Bucharest')+interval '1 day'
             then make_interval(days=>shift_days) else delta end) at time zone 'Europe/Bucharest'
          where r.project_id=target;
        if exists (
          select from business_private.project_reservations moved join public.business_inventory i on i.id=moved.inventory_id
          cross join lateral (
            select moved.starts as instant union select r.starts from business_private.project_reservations r
              where r.inventory_id=moved.inventory_id and r.starts>moved.starts and r.starts<moved.ends
          ) boundary
          where moved.project_id=target and moved.supplier_id is null
            and (select coalesce(sum(r.quantity),0) from business_private.project_reservations r
              join business_private.projects p on p.id=r.project_id where p.status<>'cancelled' and r.supplier_id is null
                and r.inventory_id=moved.inventory_id and r.starts<=boundary.instant and r.ends>boundary.instant)>i.stock_quantity
        ) then raise exception 'Equipment conflict' using errcode='23514'; end if;
        if exists (
          select from business_private.unit_events m join business_private.project_reservations mr on mr.id=m.reservation_id
          join business_private.unit_events a on a.unit_id=m.unit_id and a.kind='assigned'
          join business_private.project_reservations ar on ar.id=a.reservation_id
          join business_private.projects other on other.id=ar.project_id
          where m.kind='assigned' and mr.project_id=target and ar.project_id<>target and other.status<>'cancelled'
            and ar.starts<mr.ends and ar.ends>mr.starts
        ) then raise exception 'Assigned unit conflict' using errcode='23514'; end if;
        update business_private.crew_assignments set
          starts=((starts at time zone 'Europe/Bucharest')+delta) at time zone 'Europe/Bucharest',
          ends=((ends at time zone 'Europe/Bucharest')+delta) at time zone 'Europe/Bucharest'
          where project_id=target and status not in ('declined','cancelled','completed');
        update business_private.fleet_bookings set
          starts=((starts at time zone 'Europe/Bucharest')+delta) at time zone 'Europe/Bucharest',
          ends=((ends at time zone 'Europe/Bucharest')+delta) at time zone 'Europe/Bucharest' where project_id=target;
        if exists (
          with crew_times as (
            select person_id as person,project_id,starts,ends from business_private.crew_assignments
              where status not in ('declined','cancelled')
            union all select driver_id,project_id,starts,ends from business_private.fleet_bookings where driver_id is not null
          )
          select from crew_times m where m.project_id=target and
            (exists(select from crew_times a join business_private.projects p on p.id=a.project_id where a.project_id<>target
              and p.status<>'cancelled' and a.person=m.person and a.starts<m.ends and a.ends>m.starts)
             or exists(select from business_private.crew_absences a where a.person_id=m.person and a.starts<m.ends and a.ends>m.starts))
        ) or exists (
          select from business_private.fleet_bookings moved join business_private.fleet_bookings other
            on other.vehicle_id=moved.vehicle_id and other.project_id<>target
          join business_private.projects p on p.id=other.project_id
          where moved.project_id=target and p.status<>'cancelled' and other.starts<moved.ends and other.ends>moved.starts
        ) then raise exception 'Crew or vehicle conflict' using errcode='23514'; end if;
        update business_private.project_schedule set
          starts=((starts at time zone 'Europe/Bucharest')+delta) at time zone 'Europe/Bucharest',
          ends=((ends at time zone 'Europe/Bucharest')+delta) at time zone 'Europe/Bucharest' where project_id=target;
      end if;
    end if;
    update business_private.projects set title=name_value,phone=coalesce(p_data->>'phone',''),location=coalesce(p_data->>'location',''),
      event_day=day_value,starts=start_value,
      ends=case when entry.starts is not distinct from start_value then entry.ends else start_value+(entry.ends-entry.starts) end,
      logistics=coalesce(p_data->>'notes',''),receivable=coalesce(amount,entry.receivable),
      revenue=case when entry.quote_id is null then coalesce(amount,entry.revenue) else entry.revenue end where id=target;
  end if;
  return target;
end $$;
revoke all on function public.business_event_save(jsonb) from public,anon,authenticated;
grant execute on function public.business_event_save(jsonb) to authenticated;

create function public.business_reserve_event_day(p_project uuid,p_item uuid,p_quantity numeric) returns jsonb
language plpgsql security definer set search_path='' as $$
declare workday date; span integer;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  select coalesce(event_day,(starts at time zone 'Europe/Bucharest')::date) into strict workday
    from business_private.projects where id=p_project and status in ('planned','confirmed') for update;
  if workday is null or p_quantity is null or p_quantity<=0 then raise invalid_parameter_value; end if;
  span:=extract(epoch from (((workday+1)::timestamp at time zone 'Europe/Bucharest') -
    (workday::timestamp at time zone 'Europe/Bucharest')))/60;
  return public.business_production('reserve',jsonb_build_object('id',p_project,'item',p_item,
    'quantity',p_quantity,'starts',workday::text||'T00:00','minutes',span,'supplier','','allDay',true));
end $$;
revoke all on function public.business_reserve_event_day(uuid,uuid,numeric) from public,anon,authenticated;
grant execute on function public.business_reserve_event_day(uuid,uuid,numeric) to authenticated;

create function public.business_unit_availability(p_id uuid,p_ready boolean,p_note text) returns uuid
language plpgsql security definer set search_path='' as $$
declare model uuid;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  if p_ready is null or length(coalesce(p_note,''))>2500 then raise invalid_parameter_value; end if;
  select inventory_id into strict model from business_private.equipment_units where id=p_id and technical<>'retired';
  perform 1 from public.business_inventory where id=model for update;
  update business_private.equipment_units set technical=case when p_ready then 'ready' else 'fault' end
    where id=p_id and technical<>'retired';
  if not found then raise invalid_parameter_value; end if;
  update public.business_inventory set stock_quantity=greatest(0,catalog_quantity+business_private.unit_adjustment(model)) where id=model;
  insert into business_private.unit_events(unit_id,kind,detail,actor)
    values(p_id,case when p_ready then 'saved' else 'fault' end,
      (case when p_ready then 'Disponibil' else 'Indisponibil' end)||left(coalesce(' · '||nullif(trim(p_note),''),''),2480),auth.uid());
  return p_id;
end $$;
revoke all on function public.business_unit_availability(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.business_unit_availability(uuid,boolean,text) to authenticated;

create or replace function public.business_calendar_feed(p_token text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare feed business_private.calendar_feeds%rowtype;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then return null; end if;
  select f.* into feed from business_private.calendar_feeds f
    where f.digest=sha256(convert_to(p_token,'UTF8')) and f.active and
    (exists(select 1 from public.business_admins b where b.user_id=f.owner and b.active) or
    (f.scope='person' and exists(select 1 from business_private.crew c where c.id=f.person_id and c.account=f.owner and c.access='active')));
  if not found then return null; end if;
  if feed.scope='person' then
    return (select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'title',p.title,'location',p.location,'starts',a.starts,'ends',a.ends,
      'status',case when p.status='cancelled' or a.status in ('cancelled','declined') then 'cancelled' else a.status end)),'[]'::jsonb)
      from business_private.crew_assignments a join business_private.projects p on p.id=a.project_id where a.person_id=feed.person_id);
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'title',p.title,'location',p.location,'starts',p.starts,'ends',p.ends,'day',p.event_day,'status',p.status)),'[]'::jsonb)
    from business_private.projects p where (p.starts is not null or p.event_day is not null) and (feed.scope='all' or p.status in ('confirmed','completed','cancelled')));
end;
$$;

create or replace function public.business_production(p_operation text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  item public.business_inventory%rowtype;
  q public.business_quotes%rowtype;
  event business_private.projects%rowtype;
  start_at timestamptz;
  end_at timestamptz;
  supplier uuid;
  qty numeric;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  if p_operation = 'list' then
    return jsonb_build_object(
      'suppliers',coalesce((select jsonb_agg(s order by s.name) from business_private.suppliers s),'[]'::jsonb),
      'projects',coalesce((select jsonb_agg(p order by p.starts) from business_private.projects p),'[]'::jsonb),
      'costs',coalesce((select jsonb_agg(c) from business_private.project_costs c),'[]'::jsonb),
      'payments',coalesce((select jsonb_agg(p) from business_private.project_payments p),'[]'::jsonb),
      'schedule',coalesce((select jsonb_agg(a order by a.starts) from business_private.project_schedule a),'[]'::jsonb),
      'reservations',coalesce((select jsonb_agg(r) from business_private.project_reservations r),'[]'::jsonb));
  end if;
  target := nullif(p_data->>'id','')::uuid;
  supplier := nullif(p_data->>'supplier','')::uuid;
  if p_operation = 'supplier' then
    insert into business_private.suppliers(id,name,contact,specialties)
      values(coalesce(target,gen_random_uuid()),p_data->>'name',p_data->>'contact',p_data->>'specialties')
    on conflict(id) do update set name=excluded.name, contact=excluded.contact, specialties=excluded.specialties;
  elsif p_operation = 'project' then
    start_at := (p_data->>'starts')::timestamp at time zone 'Europe/Bucharest';
    end_at := start_at + make_interval(mins => (p_data->>'minutes')::integer);
    if nullif(p_data->>'quote','') is not null then
      select * into q from public.business_quotes where id=(p_data->>'quote')::uuid and status='accepted';
      if not found then raise invalid_parameter_value; end if;
    end if;
    if (p_data->>'minutes')::integer not between 1 and 525600 then raise invalid_parameter_value; end if;
    insert into business_private.projects(quote_id,title,location,starts,ends,revenue,receivable,logistics)
      values(q.id,coalesce(q.event_name,p_data->>'title'),coalesce(q.event_location,p_data->>'location'),
        start_at,end_at,coalesce((q.issued_document#>>'{totals,net}')::bigint,(p_data->>'revenue')::bigint),
        coalesce((q.issued_document#>>'{totals,gross}')::bigint,(p_data->>'revenue')::bigint),p_data->>'logistics')
    on conflict(quote_id) do nothing;
  else
    select * into event from business_private.projects where id=target for update;
    if not found then raise invalid_parameter_value; end if;
    case p_operation
      when 'status' then
        if event.status in ('completed','cancelled') and event.status is distinct from p_data->>'status' then
          raise invalid_parameter_value;
        end if;
        update business_private.projects set status=p_data->>'status', logistics=p_data->>'logistics' where id=target;
      when 'cost' then
        if nullif(p_data->>'cost','') is null then
          insert into business_private.project_costs(project_id,supplier_id,label,estimated,actual)
            values(target,supplier,p_data->>'label',(p_data->>'estimated')::bigint,(p_data->>'actual')::bigint);
        else
          update business_private.project_costs set supplier_id=supplier,label=p_data->>'label',
            estimated=(p_data->>'estimated')::bigint,actual=(p_data->>'actual')::bigint
            where id=(p_data->>'cost')::uuid and project_id=target;
          if not found then raise invalid_parameter_value; end if;
        end if;
      when 'payment' then
        insert into business_private.project_payments(project_id,label,amount)
          values(target,p_data->>'label',(p_data->>'amount')::bigint);
      when 'schedule' then
        if (p_data->>'minutes')::integer not between 1 and 525600 then raise invalid_parameter_value; end if;
        start_at := (p_data->>'starts')::timestamp at time zone 'Europe/Bucharest';
        end_at := start_at + make_interval(mins => (p_data->>'minutes')::integer);
        if start_at<event.starts or end_at>event.ends then raise invalid_parameter_value; end if;
        insert into business_private.project_schedule(project_id,supplier_id,kind,label,starts,ends)
          values(target,supplier,p_data->>'kind',p_data->>'label',start_at,end_at);
      when 'reserve' then
        if (p_data->>'minutes')::integer not between 1 and 525600 then raise invalid_parameter_value; end if;
        select i.* into item from public.business_inventory i where i.id=(p_data->>'item')::uuid and not i.archived
          and coalesce((to_jsonb(i)->>'asset_reservable')::boolean,true) for update;
        if not found or event.status not in ('planned','confirmed') then raise invalid_parameter_value; end if;
        start_at := (p_data->>'starts')::timestamp at time zone 'Europe/Bucharest';
        end_at := start_at + make_interval(mins => (p_data->>'minutes')::integer);
        qty := (p_data->>'quantity')::numeric;
        if qty <> round(qty,3) or (item.stock_unit='piece' and qty<>trunc(qty)) or
          end_at<=start_at or
          (case when coalesce((p_data->>'allDay')::boolean,false)
            then coalesce(event.event_day,(event.starts at time zone 'Europe/Bucharest')::date) is distinct from (start_at at time zone 'Europe/Bucharest')::date
              or (start_at at time zone 'Europe/Bucharest')::time<>'00:00'
              or (end_at at time zone 'Europe/Bucharest')<>(start_at at time zone 'Europe/Bucharest')+interval '1 day'
            else start_at<event.starts or end_at>event.ends end)
        then raise invalid_parameter_value; end if;
        if supplier is null and exists (
          with relevant as (
            select r.starts,r.ends,r.quantity from business_private.project_reservations r
              join business_private.projects p on p.id=r.project_id
              where r.inventory_id=item.id and r.supplier_id is null and p.status<>'cancelled' and r.starts<end_at and r.ends>start_at
          ), boundaries as (select start_at as instant union select starts from relevant where starts>start_at)
          select 1 from boundaries b where qty+coalesce(
            (select sum(r.quantity) from relevant r where r.starts<=b.instant and r.ends>b.instant),0)>item.stock_quantity
        ) then raise exception 'Insufficient stock in the selected interval' using errcode='23514'; end if;
        insert into business_private.project_reservations(project_id,inventory_id,supplier_id,quantity,starts,ends)
          values(target,item.id,supplier,qty,start_at,end_at);
      when 'release' then
        delete from business_private.project_reservations where project_id=target and id=(p_data->>'reservation')::uuid;
      else raise invalid_parameter_value;
    end case;
  end if;
  return '{}'::jsonb;
end;
$$;
