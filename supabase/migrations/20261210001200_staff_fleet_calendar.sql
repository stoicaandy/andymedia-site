create table business_private.crew (
  id uuid primary key default gen_random_uuid(),
  account uuid unique references auth.users(id),
  name text not null check(length(trim(name)) between 1 and 150),
  contact text not null default '' check(length(contact)<=1000),
  specialties text[] not null default '{}',
  access text not null default 'inactive' check(access in ('inactive','active','suspended')),
  own_finances boolean not null default false,
  logistics boolean not null default false,
  notes text not null default '' check(length(notes)<=2500)
);
create table business_private.fleet (
  id uuid primary key default gen_random_uuid(),
  title text not null check(length(trim(title)) between 1 and 150),
  plate text,
  technical text not null default 'ready' check(technical in ('ready','repair','inactive')),
  details jsonb not null default '{}'
);
create unique index fleet_plate_unique on business_private.fleet(upper(plate)) where plate is not null;
create table business_private.fleet_bookings (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references business_private.projects(id),
  vehicle_id uuid not null references business_private.fleet(id),
  driver_id uuid references business_private.crew(id),
  starts timestamptz not null,
  ends timestamptz not null check(ends>starts)
);
create table business_private.crew_assignments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references business_private.projects(id),
  person_id uuid not null references business_private.crew(id),
  vehicle_id uuid references business_private.fleet(id),
  duty text not null check(length(trim(duty)) between 1 and 150),
  instructions text not null default '' check(length(instructions)<=4000),
  starts timestamptz not null,
  ends timestamptz not null check(ends>starts),
  status text not null default 'pending' check(status in ('proposed','pending','confirmed','declined','cancelled','completed')),
  fee bigint check(fee>=0),
  responded_at timestamptz,
  responded_by uuid references auth.users(id)
);
create table business_private.crew_absences (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references business_private.crew(id),
  starts timestamptz not null,
  ends timestamptz not null check(ends>starts)
);
create table business_private.crew_cash (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references business_private.crew_assignments(id),
  kind text not null check(kind in ('payment','expense')),
  label text not null check(length(trim(label)) between 1 and 150),
  amount bigint not null check(amount between 1 and 1000000000),
  actor uuid references auth.users(id),
  recorded_at timestamptz not null default now()
);
create table business_private.calendar_feeds (
  id uuid primary key default gen_random_uuid(),
  digest bytea unique not null,
  scope text not null check(scope in ('all','confirmed','person')),
  person_id uuid references business_private.crew(id),
  owner uuid not null references auth.users(id),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check((scope='person')=(person_id is not null))
);
alter table business_private.crew enable row level security;
alter table business_private.fleet enable row level security;
alter table business_private.fleet_bookings enable row level security;
alter table business_private.crew_assignments enable row level security;
alter table business_private.crew_absences enable row level security;
alter table business_private.crew_cash enable row level security;
alter table business_private.calendar_feeds enable row level security;

create table business_private.crew_notices (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references business_private.crew_assignments(id) on delete cascade,
  kind text not null check(kind in ('assigned','confirmation','schedule','location','cancelled')),
  created_at timestamptz not null default now()
);
alter table business_private.crew_notices enable row level security;
create index crew_notices_assignment on business_private.crew_notices(assignment_id,created_at desc);

create function business_private.notify_crew_assignment()
returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op='INSERT' then
    insert into business_private.crew_notices(assignment_id,kind) values(new.id,'assigned');
    if new.status='pending' then
      insert into business_private.crew_notices(assignment_id,kind) values(new.id,'confirmation');
    end if;
  else
    if new.status is distinct from old.status and new.status in ('pending','cancelled') then
      insert into business_private.crew_notices(assignment_id,kind)
        values(new.id,case when new.status='pending' then 'confirmation' else 'cancelled' end);
    end if;
    if (new.starts,new.ends) is distinct from (old.starts,old.ends) then
      insert into business_private.crew_notices(assignment_id,kind) values(new.id,'schedule');
    end if;
  end if;
  return null;
end $$;
create trigger notify_crew_assignment after insert or update on business_private.crew_assignments
  for each row execute function business_private.notify_crew_assignment();

create function business_private.notify_crew_project()
returns trigger language plpgsql set search_path='' as $$
begin
  insert into business_private.crew_notices(assignment_id,kind)
    select id,case when new.status='cancelled' and old.status<>'cancelled' then 'cancelled' else 'location' end
      from business_private.crew_assignments where project_id=new.id and status not in ('declined','cancelled');
  return null;
end $$;
create trigger notify_crew_project after update on business_private.projects
  for each row when (new.location is distinct from old.location or (new.status='cancelled' and old.status<>'cancelled'))
  execute function business_private.notify_crew_project();

create function business_private.crew_can_logistics(project uuid)
returns boolean language sql stable set search_path='' as $$
  select exists(select 1 from business_private.crew c join business_private.crew_assignments a on a.person_id=c.id
    join business_private.projects p on p.id=a.project_id where c.account=auth.uid() and c.access='active'
      and c.logistics and a.status='confirmed' and p.status in ('planned','confirmed','completed') and a.project_id=project)
$$;

create function public.business_staff(p_operation text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  target uuid:=nullif(p_data->>'id','')::uuid;
  po uuid:=nullif(p_data->>'person','')::uuid;
  vehicle uuid:=nullif(p_data->>'vehicle','')::uuid;
  project uuid:=nullif(p_data->>'project','')::uuid;
  acting uuid;
  is_admin boolean:=public.business_is_admin();
  assignment business_private.crew_assignments%rowtype;
  event business_private.projects%rowtype;
  begins_at timestamptz;
  ends_at timestamptz;
  token text:=p_data->>'token';
  scope_name text:=p_data->>'scope';
  new_status text:=p_data->>'status';
begin
  select c.id into acting from business_private.crew c where c.account=auth.uid() and c.access='active';
  if p_operation='self' then return jsonb_build_object('active',acting is not null); end if;
  if not is_admin and (acting is null or p_operation not in ('mine','respond','absence','feed','revoke','scan')) then raise insufficient_privilege; end if;
  if p_operation='scan' then
    return jsonb_build_object('scans',coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select distinct r.project_id as project_id,p.title as project,i.title as label,u.unit_number as code,
          u.technical,false as container
          from business_private.equipment_units u join public.business_inventory i on i.id=u.inventory_id
          join business_private.unit_events e on e.unit_id=u.id and e.kind='assigned'
          join business_private.project_reservations r on r.id=e.reservation_id
          join business_private.projects p on p.id=r.project_id
          where u.id=target and (is_admin or business_private.crew_can_logistics(r.project_id))
        union
        select distinct r.project_id,p.title,c.label,c.code,c.technical,true
          from business_private.logistics_containers c
          join business_private.logistics_members m on m.container_id=c.id
          join business_private.unit_events e on e.unit_id=m.unit_id and e.kind='assigned'
          join business_private.project_reservations r on r.id=e.reservation_id
          join business_private.projects p on p.id=r.project_id
          where c.id=target and (is_admin or business_private.crew_can_logistics(r.project_id))
          and not exists(select 1 from business_private.logistics_members member where member.container_id=c.id
            and not exists(select 1 from business_private.unit_events x join business_private.project_reservations b on b.id=x.reservation_id
              where x.kind='assigned' and x.unit_id=member.unit_id and b.project_id=r.project_id))
      ) x
    ),'[]'::jsonb));
  end if;
  if p_operation='list' then
    return jsonb_build_object(
      'today',(now() at time zone 'Europe/Bucharest')::date,
      'people',coalesce((select jsonb_agg(to_jsonb(c) order by c.name) from business_private.crew c),'[]'::jsonb),
      'vehicles',coalesce((select jsonb_agg(to_jsonb(v) order by v.title) from business_private.fleet v),'[]'::jsonb),
      'assignments',coalesce((select jsonb_agg(to_jsonb(a) order by a.starts) from business_private.crew_assignments a),'[]'::jsonb),
      'vehiclesBooked',coalesce((select jsonb_agg(to_jsonb(b) order by b.starts) from business_private.fleet_bookings b),'[]'::jsonb),
      'cash',coalesce((select jsonb_agg(to_jsonb(r)) from business_private.crew_cash r),'[]'::jsonb),
      'absences',coalesce((select jsonb_agg(to_jsonb(a) order by a.starts) from business_private.crew_absences a),'[]'::jsonb),
      'feeds',coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'scope',f.scope,'person_id',f.person_id)) from business_private.calendar_feeds f where f.active),'[]'::jsonb));
  end if;
  if p_operation='mine' then
    if acting is null then raise insufficient_privilege; end if;
    return jsonb_build_object('personId',acting,'assignments',coalesce((
      select jsonb_agg(jsonb_build_object('id',a.id,'project_id',a.project_id,'title',p.title,'location',p.location,
        'starts',a.starts,'ends',a.ends,'status',case when p.status='cancelled' then 'cancelled' else a.status end,
        'duty',a.duty,'instructions',a.instructions,'vehicle',v.title,
        'finance',case when c.own_finances then jsonb_build_object('fee',a.fee,'paid',coalesce((
          select sum(cr.amount) from business_private.crew_cash cr where cr.assignment_id=a.id and cr.kind='payment'
        ),0)) end) order by a.starts)
      from business_private.crew_assignments a join business_private.projects p on a.project_id=p.id
      join business_private.crew c on c.id=a.person_id left join business_private.fleet v on v.id=a.vehicle_id
      where a.person_id=acting
    ),'[]'::jsonb),'notices',coalesce((select jsonb_agg(to_jsonb(recent) order by recent.created_at desc) from (
      select n.id,n.kind,n.created_at,p.title from business_private.crew_notices n
      join business_private.crew_assignments a on a.id=n.assignment_id join business_private.projects p on p.id=a.project_id
      where a.person_id=acting order by n.created_at desc limit 12
    ) recent),'[]'::jsonb),'feeds',coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'scope',f.scope)) from business_private.calendar_feeds f
      where f.owner=auth.uid() and f.active),'[]'::jsonb));
  end if;
  if p_operation='person' then
    insert into business_private.crew(id,account,name,contact,specialties,access,own_finances,notes,logistics)
      values(coalesce(target,gen_random_uuid()),nullif(p_data->>'account','')::uuid,p_data->>'name',coalesce(p_data->>'contact',''),
        array(select trim(value) from jsonb_array_elements_text(p_data->'specialties') where length(trim(value)) between 1 and 75),
        p_data->>'access',coalesce((p_data->>'ownFinances')::boolean,false),coalesce(p_data->>'notes',''),
        coalesce((p_data->>'logistics')::boolean,false))
      on conflict(id) do update set account=excluded.account,name=excluded.name,contact=excluded.contact,
        specialties=excluded.specialties,access=excluded.access,own_finances=excluded.own_finances,notes=excluded.notes,logistics=excluded.logistics
      returning id into target;
  elsif p_operation='vehicle' then
    if jsonb_typeof(p_data->'details') is distinct from 'object' or pg_column_size(p_data->'details')>12000 then raise invalid_parameter_value; end if;
    insert into business_private.fleet(id,title,plate,technical,details)
      values(coalesce(target,gen_random_uuid()),p_data->>'title',nullif(p_data->>'plate',''),p_data->>'technical',p_data->'details')
      on conflict(id) do update set title=excluded.title,plate=excluded.plate,technical=excluded.technical,details=excluded.details
      returning id into target;
  elsif p_operation in ('assign','trip','absence') then
    if p_operation='absence' then
      project:=null;
      if not is_admin then po:=acting; end if;
    else
      select * into event from business_private.projects p where p.id=project and p.status in ('planned','confirmed') for update;
      if not found then raise invalid_parameter_value; end if;
    end if;
    begins_at:=coalesce((nullif(p_data->>'starts','')::timestamp at time zone 'Europe/Bucharest'),event.starts);
    ends_at:=coalesce(begins_at+make_interval(mins=>(p_data->>'minutes')::integer),event.ends);
    if begins_at is null or ends_at is null or ends_at<=begins_at then raise invalid_parameter_value; end if;
    if po is not null then
      perform 1 from business_private.crew where id=po for update;
      if not found then raise invalid_parameter_value; end if;
      if exists(select 1 from business_private.crew_assignments a join business_private.projects p on p.id=a.project_id
        where a.person_id=po and p.status<>'cancelled' and a.status not in ('cancelled','declined')
        and a.starts<ends_at and a.ends>begins_at and (project is null or a.project_id<>project))
        or exists(select 1 from business_private.fleet_bookings b join business_private.projects p on p.id=b.project_id
        where b.driver_id=po and p.status<>'cancelled' and b.starts<ends_at and b.ends>begins_at
          and (project is null or b.project_id<>project)) then
        raise exception 'Person has another assignment' using errcode='23514';
      end if;
    end if;
    if p_operation='absence' then
      insert into business_private.crew_absences(person_id,starts,ends) values(po,begins_at,ends_at) returning id into target;
    elsif p_operation='assign' then
      if po is null or exists(select 1 from business_private.crew_absences a where a.person_id=po and a.starts<ends_at and a.ends>begins_at)
        then raise exception 'Person unavailable' using errcode='23514'; end if;
      if vehicle is not null and not exists(select 1 from business_private.fleet_bookings b where b.project_id=project and b.vehicle_id=vehicle)
        then raise invalid_parameter_value; end if;
      insert into business_private.crew_assignments(project_id,person_id,vehicle_id,duty,instructions,starts,ends,status,fee)
        values(project,po,vehicle,p_data->>'duty',coalesce(p_data->>'instructions',''),begins_at,ends_at,coalesce(new_status,'pending'),
          (p_data->>'fee')::bigint) returning id into target;
    else
      perform 1 from business_private.fleet where id=vehicle and technical='ready' for update;
      if not found then raise invalid_parameter_value; end if;
      if exists(select 1 from business_private.fleet_bookings b join business_private.projects p on p.id=b.project_id
        where b.vehicle_id=vehicle and p.status<>'cancelled' and b.starts<ends_at and b.ends>begins_at)
        then raise exception 'Vehicle already booked' using errcode='23514'; end if;
      if po is not null and (exists(select 1 from business_private.fleet_bookings b join business_private.projects p on p.id=b.project_id
        where b.driver_id=po and p.status<>'cancelled' and b.starts<ends_at and b.ends>begins_at) or exists (
        select 1 from business_private.crew_absences a where a.person_id=po and a.starts<ends_at and a.ends>begins_at))
        then raise exception 'Driver unavailable' using errcode='23514'; end if;
      insert into business_private.fleet_bookings(project_id,vehicle_id,driver_id,starts,ends)
        values(project,vehicle,po,begins_at,ends_at) returning id into target;
    end if;
  elsif p_operation='respond' then
    select * into assignment from business_private.crew_assignments where id=target for update;
    if not found or (not is_admin and (assignment.person_id<>acting or assignment.status not in ('pending','proposed') or
       new_status not in ('confirmed','declined') or exists (select 1 from business_private.projects p where p.id=assignment.project_id and p.status='cancelled')))
       then raise insufficient_privilege; end if;
    if new_status in ('proposed','pending','confirmed') then
      perform 1 from business_private.crew c where c.id=assignment.person_id for update;
      if exists(select 1 from business_private.crew_assignments a join business_private.projects p on p.id=a.project_id
        where a.person_id=assignment.person_id and a.project_id<>assignment.project_id and p.status<>'cancelled'
          and a.status not in ('cancelled','declined') and a.starts<assignment.ends and a.ends>assignment.starts)
        or exists(select 1 from business_private.crew_absences a where a.person_id=assignment.person_id
          and a.starts<assignment.ends and a.ends>assignment.starts)
        then raise exception 'Assignment now overlaps another booking' using errcode='23514'; end if;
    end if;
    update business_private.crew_assignments set status=new_status,responded_at=now(),responded_by=auth.uid() where id=target;
  elsif p_operation='cash' then
    insert into business_private.crew_cash(assignment_id,kind,label,amount,actor)
      values(target,p_data->>'kind',p_data->>'label',(p_data->>'amount')::bigint,auth.uid());
  elsif p_operation='feed' then
    if token is null or token !~ '^[a-f0-9]{64}$' or (not is_admin and (scope_name is distinct from 'person' or po is distinct from acting))
      then raise insufficient_privilege; end if;
    update business_private.calendar_feeds set active=false where owner=auth.uid() and scope=scope_name and person_id is not distinct from po;
    insert into business_private.calendar_feeds(digest,scope,person_id,owner)
      values(sha256(convert_to(token,'UTF8')),scope_name,po,auth.uid()) returning id into target;
  elsif p_operation='revoke' then
    update business_private.calendar_feeds set active=false where id=target and (is_admin or owner=auth.uid());
  else raise invalid_parameter_value; end if;
  return jsonb_build_object('id',target);
end;
$$;
revoke all on function public.business_staff(text,jsonb) from public,anon,authenticated;
grant execute on function public.business_staff(text,jsonb) to authenticated;

create function public.business_calendar_feed(p_token text)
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
  return (select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'title',p.title,'location',p.location,'starts',p.starts,'ends',p.ends,'status',p.status)),'[]'::jsonb)
    from business_private.projects p where feed.scope='all' or p.status in ('confirmed','completed','cancelled'));
end;
$$;
revoke all on function public.business_calendar_feed(text) from public,anon,authenticated;
grant execute on function public.business_calendar_feed(text) to anon,authenticated;
