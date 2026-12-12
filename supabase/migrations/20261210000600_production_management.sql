create table business_private.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null check(length(trim(name)) between 1 and 200),
  contact text not null default '' check(length(contact) <= 1200),
  specialties text not null default '' check(length(specialties) <= 2000)
);
create table business_private.projects (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid unique references public.business_quotes(id),
  title text not null check(length(trim(title)) between 1 and 250),
  location text not null default '' check(length(location) <= 300),
  starts timestamptz not null,
  ends timestamptz not null check(ends > starts),
  status text not null default 'planned' check(status in ('planned','confirmed','completed','cancelled')),
  revenue bigint not null default 0 check(revenue >= 0),
  receivable bigint not null default 0 check(receivable >= 0),
  logistics text not null default '' check(length(logistics) <= 3000)
);
create table business_private.project_costs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references business_private.projects(id),
  supplier_id uuid references business_private.suppliers(id),
  label text not null check(length(trim(label)) between 1 and 250),
  estimated bigint not null check(estimated >= 0),
  actual bigint check(actual >= 0)
);
create table business_private.project_payments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references business_private.projects(id),
  label text not null check(length(trim(label)) between 1 and 150),
  amount bigint not null check(amount > 0),
  recorded_at timestamptz not null default now()
);
create table business_private.project_reservations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references business_private.projects(id),
  inventory_id uuid not null references public.business_inventory(id),
  supplier_id uuid references business_private.suppliers(id),
  quantity numeric(12,3) not null check(quantity > 0),
  starts timestamptz not null,
  ends timestamptz not null check(ends > starts)
);
create index project_reservations_equipment_date on business_private.project_reservations(inventory_id,starts,ends);
create table business_private.project_schedule (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references business_private.projects(id),
  supplier_id uuid references business_private.suppliers(id),
  kind text not null check(kind in ('transport','montaj','probe','spectacol','demontaj','personal','logistica')),
  label text not null check(length(trim(label)) between 1 and 250),
  starts timestamptz not null,
  ends timestamptz not null check(ends > starts)
);
alter table business_private.suppliers enable row level security;
alter table business_private.projects enable row level security;
alter table business_private.project_costs enable row level security;
alter table business_private.project_payments enable row level security;
alter table business_private.project_reservations enable row level security;
alter table business_private.project_schedule enable row level security;

create function public.business_production(p_operation text, p_data jsonb)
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
          start_at<event.starts or end_at>event.ends or end_at<=start_at then raise invalid_parameter_value; end if;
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
revoke all on function public.business_production(text,jsonb) from public,anon,authenticated;
grant execute on function public.business_production(text,jsonb) to authenticated;
