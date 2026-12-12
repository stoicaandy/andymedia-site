create table business_private.logistics_types (
  name text primary key check(length(trim(name)) between 1 and 75)
);
insert into business_private.logistics_types values ('Flightcase'),('Rack'),('GeantÄƒ'),('LadÄƒ de transport'),('Cutie de cabluri'),('Dolly'),('Container'),('HusÄƒ');
create sequence business_private.container_number;
create table business_private.logistics_acquisitions (
  id uuid primary key,
  model_id uuid not null references public.business_inventory(id),
  details jsonb not null
);
create table business_private.logistics_containers (
  id uuid primary key default gen_random_uuid(),
  code text unique not null default ('CT-' || lpad(nextval('business_private.container_number')::text,6,'0')),
  label text not null check(length(trim(label)) between 1 and 160),
  type text not null references business_private.logistics_types(name),
  acquisition_id uuid references business_private.logistics_acquisitions(id),
  location text not null default '' check(length(location)<=300),
  technical text not null default 'ready' check(technical in ('ready','fault','maintenance','retired')),
  dimensions text not null default '' check(length(dimensions)<=100),
  weight_kg numeric check(weight_kg between 0 and 99999),
  photo_id uuid,
  billable_model_id uuid references public.business_inventory(id),
  notes text not null default '' check(length(notes)<=2500)
);
create table business_private.logistics_members (
  unit_id uuid primary key references business_private.equipment_units(id),
  container_id uuid not null references business_private.logistics_containers(id)
);
create table business_private.logistics_groups (
  id uuid primary key default gen_random_uuid(),
  label text not null check(length(trim(label)) between 1 and 160),
  units uuid[] not null check(cardinality(units) between 1 and 500)
);
create table business_private.logistics_events (
  id bigint generated always as identity primary key,
  container_id uuid not null references business_private.logistics_containers(id),
  project_id uuid references business_private.projects(id),
  kind text not null check(kind in ('loaded','returned','moved-in','moved-out','missing','fault')),
  snapshot jsonb not null,
  actor uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
create unique index logistics_movement_once on business_private.logistics_events(container_id,project_id,kind)
  where project_id is not null and kind in ('loaded','returned');

alter table business_private.equipment_units add column acquisition_id uuid references business_private.logistics_acquisitions(id);
alter table business_private.logistics_types enable row level security;
alter table business_private.logistics_acquisitions enable row level security;
alter table business_private.logistics_containers enable row level security;
alter table business_private.logistics_members enable row level security;
alter table business_private.logistics_groups enable row level security;
alter table business_private.logistics_events enable row level security;

create function public.business_logistics(p_operation text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  target uuid := nullif(p_data->>'id','')::uuid;
  project uuid := nullif(p_data->>'project','')::uuid;
  current_model public.business_inventory%rowtype;
  current_unit business_private.equipment_units%rowtype;
  box business_private.logistics_containers%rowtype;
  box_id uuid;
  previous_box uuid;
  item_id uuid;
  chosen uuid[];
  created_units uuid[] := '{}';
  batch record;
  part record;
  n integer;
  idx integer;
  part_index integer := 0;
  number_assigned integer;
  ordinal integer;
  acquisition_cost integer;
  requested jsonb;
  contents jsonb;
  old_log jsonb;
  mode text;
  begins_at timestamptz;
  ends_at timestamptz;
  booking uuid;
  last_move record;
begin
  if not public.business_is_admin() then
    if p_operation not in ('loaded','returned','fault','missing') or not business_private.crew_can_logistics(project)
      then raise insufficient_privilege; end if;
  end if;
  if p_operation='lookup' then
    return (select jsonb_build_object('container',true,'photoId',c.photo_id)
      from business_private.logistics_containers c where c.id=target);
  end if;
  if p_operation='list' then
    return jsonb_build_object(
      'types',coalesce((select jsonb_agg(t.name order by t.name) from business_private.logistics_types t),'[]'::jsonb),
      'containers',coalesce((select jsonb_agg(c order by c.code) from business_private.logistics_containers c),'[]'::jsonb),
      'members',coalesce((select jsonb_agg(m) from business_private.logistics_members m),'[]'::jsonb),
      'groups',coalesce((select jsonb_agg(g order by g.label) from business_private.logistics_groups g),'[]'::jsonb),
      'acquisitionUnits',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'acquisition_id',u.acquisition_id))
        from business_private.equipment_units u where u.acquisition_id is not null),'[]'::jsonb));
  end if;
  if p_operation='acquisition' then
    return (select jsonb_build_object('id',a.id,'model',to_jsonb(i),'details',a.details)
      from business_private.logistics_acquisitions a join public.business_inventory i on i.id=a.model_id where a.id=target);
  end if;
  if p_operation='history' then
    return jsonb_build_object('events',coalesce((select jsonb_agg(to_jsonb(e)) from (
      select l.kind,l.project_id,l.created_at,l.snapshot from business_private.logistics_events l
      where l.container_id=target order by l.id desc limit 100
    ) e),'[]'::jsonb));
  end if;
  -- Keep membership edits ordered with bulk movements.
  perform pg_advisory_xact_lock(hashtext('andymedia-logistics-write'));

  if p_operation='type' then
    insert into business_private.logistics_types values (trim(p_data->>'label')) on conflict do nothing;
  elsif p_operation='container' then
    insert into business_private.logistics_containers(id,label,type,location,technical,dimensions,weight_kg,notes,billable_model_id)
      values(coalesce(target,gen_random_uuid()),trim(p_data->>'label'),p_data->>'type',
        coalesce(p_data->>'location',''),coalesce(p_data->>'technical','ready'),coalesce(p_data->>'dimensions',''),
        (p_data->>'weight')::numeric,coalesce(p_data->>'notes',''),(p_data->>'billableModel')::uuid)
      on conflict(id) do update set label=excluded.label,type=excluded.type,location=excluded.location,
        technical=excluded.technical,dimensions=excluded.dimensions,weight_kg=excluded.weight_kg,notes=excluded.notes,
        billable_model_id=excluded.billable_model_id
      returning id into target;
  elsif p_operation='photo' then
    update business_private.logistics_containers set photo_id=(p_data->>'photo')::uuid where id=target;
    if not found then raise invalid_parameter_value; end if;
  elsif p_operation='group' then
    select array_agg(distinct value::uuid) into chosen from jsonb_array_elements_text(p_data->'units');
    if chosen is null or exists(select 1 from unnest(chosen) x(id) left join business_private.equipment_units u on u.id=x.id where u.id is null)
      then raise invalid_parameter_value; end if;
    insert into business_private.logistics_groups(id,label,units) values(coalesce(target,gen_random_uuid()),trim(p_data->>'label'),chosen)
      on conflict (id) do update set label=excluded.label,units=excluded.units returning id into target;
  elsif p_operation='register' then
    if target is null then raise invalid_parameter_value; end if;
    if exists(select 1 from business_private.logistics_acquisitions a where a.id=target) then return jsonb_build_object('id',target); end if;
    n := (p_data->>'quantity')::integer;
    mode := p_data->>'mode';
    acquisition_cost := (p_data->>'cost')::integer;
    if n is null or n not between 1 and 500 or acquisition_cost<0 or mode not in ('new','added','existing') or
       (mode='new' and coalesce(p_data->>'assetKind','rental')<>'rental' and p_data->>'rate' is not null) or
       jsonb_typeof(p_data->'series') is distinct from 'array' or jsonb_array_length(p_data->'series')>n or
       jsonb_typeof(p_data->'packing') is distinct from 'array' then raise invalid_parameter_value; end if;
    if mode='new' then
      if length(trim(coalesce(p_data->>'title',''))) not between 1 and 200 then raise invalid_parameter_value; end if;
      select greatest(29,coalesce(max(inventory_number),0))+1 into number_assigned from public.business_inventory;
      insert into public.business_inventory(inventory_number,title,category,stock_quantity,stock_unit)
        values(number_assigned,trim(p_data->>'title'),p_data->>'category',n,'piece') returning * into current_model;
      if coalesce(p_data->>'assetKind','rental')<>'rental' then
        perform public.business_asset_flags(current_model.id,jsonb_build_object('kind',p_data->>'assetKind',
          'register',true,'qr',true,'reservable',false,'rentable',false,'public',false,'internal',true));
      end if;
    else
      select * into current_model from public.business_inventory where id=(p_data->>'model')::uuid and not archived and stock_unit='piece' for update;
      if not found then raise invalid_parameter_value; end if;
      if not coalesce((to_jsonb(current_model)->>'asset_register')::boolean,true) or
        (p_data->>'rate' is not null and not coalesce((to_jsonb(current_model)->>'asset_rentable')::boolean,true))
        then raise invalid_parameter_value; end if;
      if mode='existing' and n+(select count(*) from business_private.equipment_units u
        where u.inventory_id=current_model.id and not u.additional)>current_model.catalog_quantity then raise invalid_parameter_value; end if;
      number_assigned := current_model.inventory_number;
    end if;
    insert into business_private.logistics_acquisitions(id,model_id,details)
      values(target,current_model.id,p_data - array['series','packing']);
    for idx in 1..n loop
      -- Existing manually assigned identifiers are never rewritten.
      loop
        part_index := part_index+1;
        exit when not exists(select 1 from business_private.equipment_units u where upper(u.unit_number)=
          'INV '||lpad(number_assigned::text,greatest(3,length(number_assigned::text)),'0')||'-'||lpad(part_index::text,greatest(3,length(part_index::text)),'0'));
      end loop;
      insert into business_private.equipment_units(inventory_id,unit_number,serial,additional,purchase_date,purchase_bani,supplier_id,warranty_until,acquisition_id)
        values(current_model.id,
          'INV '||lpad(number_assigned::text,greatest(3,length(number_assigned::text)),'0')||'-'||lpad(part_index::text,greatest(3,length(part_index::text)),'0'),
          nullif(trim(p_data->'series'->>(idx-1)),''),mode='added',(p_data->>'purchased')::date,
          case when p_data->>'costMode'='total' then acquisition_cost/n+(case when idx<=mod(acquisition_cost,n) then 1 else 0 end) else acquisition_cost end,
          (p_data->>'supplier')::uuid,(p_data->>'warranty')::date,target)
        returning id into item_id;
      created_units:=array_append(created_units,item_id);
      insert into business_private.unit_events(unit_id,kind,detail,actor) values(item_id,'saved','Inventariere Ã®n lot',auth.uid());
    end loop;
    if mode='added' then update public.business_inventory set stock_quantity=greatest(0,catalog_quantity+business_private.unit_adjustment(current_model.id)) where id=current_model.id; end if;
    ordinal:=0;
    for part in select * from jsonb_to_recordset(p_data->'packing') as x(box uuid,type text,label text,quantity integer) loop
      if part.quantity is null or part.quantity<1 or ordinal+part.quantity>n then raise invalid_parameter_value; end if;
      if part.box is null then
        insert into business_private.logistics_containers(label,type,acquisition_id) values(part.label,part.type,target)
          returning id into box_id;
      else
        select id into box_id from business_private.logistics_containers where id=part.box and technical='ready' for update;
        if not found or exists(select 1 from business_private.logistics_events e where e.container_id=box_id and e.kind='loaded'
          and not exists(select 1 from business_private.logistics_events r where r.container_id=e.container_id and r.project_id=e.project_id and r.kind='returned'))
          then raise invalid_parameter_value; end if;
      end if;
      insert into business_private.logistics_members(unit_id,container_id)
        select unnest(created_units[ordinal+1:ordinal+part.quantity]),box_id;
      ordinal:=ordinal+part.quantity;
    end loop;
    if p_data->>'rate' is not null then
      select r.id into booking from public.business_rates r where inventory_id=current_model.id order by r.created_at desc,r.id desc limit 1;
      perform public.business_save_rate(current_model.id,null,booking,(p_data->>'rate')::integer,p_data->>'billing',
        (p_data->>'conversion')::numeric,1440,'',true);
    end if;
  elsif p_operation='link' then
    update public.business_inventory i set sanity_id='rapid-'||target::text,stock_quantity=i.catalog_quantity,
      source_updated_at=(p_data->>'publishedAt')::timestamptz
      from business_private.logistics_acquisitions a where a.id=target and a.model_id=i.id
        and (i.sanity_id is null or i.sanity_id='rapid-'||target::text);
    if not found then raise invalid_parameter_value; end if;
  elsif p_operation='move' then
    item_id := (p_data->>'unit')::uuid;
    perform 1 from business_private.equipment_units where id=item_id and technical<>'retired' for update;
    if not found then raise invalid_parameter_value; end if;
    select m.container_id into previous_box from business_private.logistics_members m where unit_id=item_id;
    perform 1 from business_private.logistics_containers c where c.id in (target,previous_box) order by c.id for update;
    if exists(select 1 from business_private.logistics_containers c where c.id=target and c.technical<>'ready') or exists (
      select 1 from business_private.logistics_events e where e.container_id in (target,previous_box) and e.kind='loaded'
        and not exists(select 1 from business_private.logistics_events r where r.container_id=e.container_id and r.project_id=e.project_id and r.kind='returned')
    ) then raise exception 'Container is loaded or unavailable' using errcode='23514'; end if;
    if target is distinct from previous_box then
      if previous_box is not null then insert into business_private.logistics_events(container_id,kind,snapshot)
        values(previous_box,'moved-out',jsonb_build_object('unit',item_id)); end if;
      if target is null then delete from business_private.logistics_members where unit_id=item_id;
      else
        insert into business_private.logistics_members values(item_id,target) on conflict(unit_id) do update set container_id=excluded.container_id;
        insert into business_private.logistics_events(container_id,kind,snapshot) values(target,'moved-in',jsonb_build_object('unit',item_id));
      end if;
    end if;
  elsif p_operation in ('reserve','loaded','returned','missing','fault') then
    perform 1 from business_private.projects p where p.id=project and
      (p_operation in ('returned','missing','fault') or p.status in ('planned','confirmed')) for update;
    if not found then raise invalid_parameter_value; end if;
    select * into box from business_private.logistics_containers where id=target for update;
    if p_operation='reserve' then
      begins_at := (p_data->>'starts')::timestamp at time zone 'Europe/Bucharest';
      ends_at := begins_at + make_interval(mins=>(p_data->>'minutes')::integer);
      if begins_at is null or ends_at is null or ends_at<=begins_at or not exists (
        select 1 from business_private.projects p where p.id=project and begins_at>=p.starts and ends_at<=p.ends
      ) then raise invalid_parameter_value; end if;
      select g.units into chosen from business_private.logistics_groups g where g.id=target;
      if chosen is null then select array_agg(m.unit_id) into chosen from business_private.logistics_members m where m.container_id=target; end if;
      if chosen is null or (box.id is not null and box.technical<>'ready') then raise invalid_parameter_value; end if;
      for batch in select u.id from business_private.equipment_units u where u.id=any(chosen) order by u.inventory_id,u.id loop
        select * into current_unit from business_private.equipment_units where id=batch.id;
        if current_unit.technical<>'ready' then raise exception 'Unit unavailable' using errcode='23514'; end if;
        if exists(select 1 from business_private.unit_events e join business_private.project_reservations r on r.id=e.reservation_id
          where e.unit_id=batch.id and e.kind='assigned' and r.project_id=project
            and r.starts<=begins_at and r.ends>=ends_at and r.ends>now()) then continue; end if;
        select r.id into booking from business_private.project_reservations r
          where r.project_id=project and r.inventory_id=current_unit.inventory_id and r.supplier_id is null and r.ends>now()
            and r.starts<=begins_at and r.ends>=ends_at
            and r.quantity>(select count(*) from business_private.unit_events e where e.kind='assigned' and e.reservation_id=r.id)
          order by r.starts,r.id limit 1;
        if booking is null then
          perform public.business_production('reserve',jsonb_build_object(
            'id',project,'item',current_unit.inventory_id,'quantity',1,'starts',p_data->>'starts','minutes',p_data->>'minutes'));
          select r.id into booking from business_private.project_reservations r
            where r.project_id=project and r.inventory_id=current_unit.inventory_id and r.supplier_id is null
              and r.starts=begins_at and r.ends=ends_at and
              r.quantity>(select count(*) from business_private.unit_events e where e.kind='assigned' and e.reservation_id=r.id)
            order by r.id limit 1;
        end if;
        perform public.business_units('assign',jsonb_build_object('id',current_unit.id,'project',project,'reservation',booking));
      end loop;
    else
      if box.id is null then raise invalid_parameter_value; end if;
      select e.snapshot into old_log from business_private.logistics_events e
        where e.container_id=target and e.project_id=project and e.kind='loaded';
      if p_operation='loaded' then
        if exists(select 1 from business_private.logistics_events e where e.container_id=target and e.kind='loaded'
          and not exists(select 1 from business_private.logistics_events r where r.container_id=e.container_id and r.project_id=e.project_id and r.kind='returned'))
          then
            if old_log is not null then return jsonb_build_object('id',target); end if;
            raise exception 'Container is already loaded' using errcode='23514';
        end if;
        if old_log is not null then return jsonb_build_object('id',target); end if;
        if box.technical<>'ready' then raise invalid_parameter_value; end if;
        select jsonb_agg(jsonb_build_object('id',u.id,'number',u.unit_number,'title',i.title,'technical',u.technical) order by u.id)
          into contents from business_private.logistics_members m join business_private.equipment_units u on u.id=m.unit_id
          join public.business_inventory i on i.id=u.inventory_id where m.container_id=target;
      else
        if old_log is null then raise invalid_parameter_value; end if;
        if exists(select 1 from business_private.logistics_events e where e.container_id=target and e.project_id=project and e.kind='returned')
          then return jsonb_build_object('id',target); end if;
        contents:=old_log;
      end if;
      if contents is null then raise invalid_parameter_value; end if;
      if p_operation in ('missing','fault') then
        item_id:=(p_data->>'unit')::uuid;
        if not exists(select 1 from jsonb_array_elements(contents) x where x->>'id'=item_id::text) then raise invalid_parameter_value; end if;
        if exists(select 1 from business_private.logistics_events e where e.container_id=target and e.project_id=project
          and e.kind=p_operation and e.snapshot->>'unit'=item_id::text) then return jsonb_build_object('id',target); end if;
        perform public.business_units('fault',jsonb_build_object('id',item_id,'project',project,'detail',
          (case when p_operation='missing' then 'Lipsă în container ' else 'Defecțiune constatată la container ' end)||box.code));
        contents:=jsonb_build_object('unit',item_id);
      else
        requested:='[]'::jsonb;
        for batch in select x.* from jsonb_to_recordset(contents) as x(id uuid,number text,title text,technical text)
          join business_private.equipment_units u on u.id=x.id order by u.inventory_id,u.id loop
          select e.kind,e.project_id into last_move from business_private.unit_events e
            where e.unit_id=batch.id and e.kind in ('loaded','returned') order by e.created_at desc,e.id limit 1;
          if p_operation='returned' and exists(select 1 from business_private.logistics_events e
             where e.container_id=target and e.project_id=project and e.kind='missing' and e.snapshot->>'unit'=batch.id::text) then
            requested:=requested||jsonb_build_array(to_jsonb(batch)||jsonb_build_object('result','missing'));
            continue;
          end if;
          if last_move.kind is distinct from p_operation or last_move.project_id is distinct from project then
            perform public.business_units(p_operation,jsonb_build_object('id',batch.id,'project',project));
          end if;
          requested:=requested||jsonb_build_array(to_jsonb(batch)||jsonb_build_object('result',p_operation,'technical',
            (select u.technical from business_private.equipment_units u where u.id=batch.id)));
        end loop;
        contents:=requested;
      end if;
      insert into business_private.logistics_events(container_id,project_id,kind,snapshot) values(target,project,p_operation,contents);
    end if;
  else raise invalid_parameter_value;
  end if;
  return jsonb_build_object('id',target);
end;
$$;
revoke all on function public.business_logistics(text,jsonb) from public,anon,authenticated;
grant execute on function public.business_logistics(text,jsonb) to authenticated;

do $$
begin
  if to_regclass('storage.objects') is not null then
    execute 'create policy andymedia_container_media_insert on storage.objects for insert to authenticated
      with check (bucket_id=''andymedia-private'' and public.business_is_admin() and name ~ ''^containers/[a-f0-9-]+/[a-f0-9-]+$'')';
  end if;
end;
$$;
