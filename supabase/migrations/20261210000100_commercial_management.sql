begin;

create schema business_private;
revoke all on schema business_private from public, anon, authenticated;

create table public.business_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create function public.business_is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.business_admins where user_id = auth.uid() and active
  );
$$;

create table public.business_inventory (
  id uuid primary key default gen_random_uuid(),
  inventory_number integer not null unique check (inventory_number > 0),
  sanity_id text unique check (sanity_id is null or sanity_id ~ '^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$'
    and sanity_id !~ '^(drafts|versions)\.'),
  title text not null check (length(btrim(title)) between 1 and 200),
  category text check (length(category) <= 120),
  stock_quantity numeric(12,3) not null check (stock_quantity between 0 and 99999999),
  stock_unit text not null check (stock_unit in ('piece', 'square-metre', 'linear-metre')),
  archived boolean not null default false,
  source_updated_at timestamptz,
  updated_at timestamptz not null default now(),
  check (stock_unit <> 'piece' or trunc(stock_quantity) = stock_quantity)
);

create table business_private.sync_state (
  singleton boolean primary key default true check (singleton),
  source text,
  observed_at timestamptz
);
insert into business_private.sync_state default values;

create table public.business_services (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 150),
  notes text not null default '' check (length(notes) <= 2000),
  archived boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.business_rates (
  id uuid primary key default gen_random_uuid(),
  inventory_id uuid references public.business_inventory(id),
  service_id uuid references public.business_services(id),
  currency text not null default 'RON' check (currency = 'RON'),
  amount_bani integer not null check (amount_bani between 0 and 1000000000),
  billing_unit text not null check (billing_unit in ('bucată','pereche','set','sistem','m²','m','prestație','zi','oră')),
  units_per_billing numeric(12,3) not null check (units_per_billing between 0.001 and 100000),
  duration_minutes integer check (duration_minutes between 1 and 525600),
  conditions text not null default '' check (length(conditions) <= 2000),
  status text not null check (status in ('draft','active','retired')),
  valid_from timestamptz,
  valid_to timestamptz,
  replaces_id uuid references public.business_rates(id),
  created_at timestamptz not null default clock_timestamp(),
  created_by uuid references auth.users(id) on delete set null,
  check (num_nonnulls(inventory_id, service_id) = 1),
  check ((status = 'draft' and valid_from is null and valid_to is null)
    or (status = 'active' and valid_from is not null and valid_to is null)
    or (status = 'retired' and valid_from is not null and valid_to >= valid_from and valid_to is not null))
);
create unique index business_rates_inventory_active on public.business_rates(inventory_id) where status = 'active';
create unique index business_rates_service_active on public.business_rates(service_id) where status = 'active';
create index business_rates_inventory_history on public.business_rates(inventory_id, created_at desc);
create index business_rates_service_history on public.business_rates(service_id, created_at desc);

create table public.business_clients (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('PF','PJ')),
  name text not null check (length(btrim(name)) between 1 and 200),
  tax_id text not null default '' check (length(tax_id) <= 32),
  registration_no text not null default '' check (length(registration_no) <= 64),
  billing_address text not null default '' check (length(billing_address) <= 500),
  contact_name text not null default '' check (length(contact_name) <= 150),
  email text not null default '' check (length(email) <= 254),
  phone text not null default '' check (length(phone) <= 40),
  notes text not null default '' check (length(notes) <= 2000),
  archived boolean not null default false,
  updated_at timestamptz not null default now()
);
create index business_clients_name on public.business_clients(archived, name);

create table public.business_company (
  singleton boolean primary key default true check (singleton),
  name text not null check (length(btrim(name)) between 1 and 200),
  tax_id text not null default '' check (length(tax_id) <= 32),
  registration_no text not null default '' check (length(registration_no) <= 64),
  billing_address text not null default '' check (length(billing_address) <= 500),
  bank text not null default '' check (length(bank) <= 120),
  iban text not null default '' check (length(iban) <= 42),
  email text not null default '' check (length(email) <= 254),
  phone text not null default '' check (length(phone) <= 40),
  conditions text not null default '' check (length(conditions) <= 4000),
  vat_registered boolean,
  vat_basis_points integer check (vat_basis_points between 0 and 10000),
  updated_at timestamptz not null default now(),
  check ((vat_registered is true and vat_basis_points is not null) or
    (vat_registered is distinct from true and vat_basis_points is null))
);

create table public.business_quotes (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.business_clients(id),
  event_name text not null default '',
  event_date date,
  event_location text not null default '',
  valid_until date,
  status text not null default 'draft' check (status in ('draft','issued','sent','accepted','rejected','expired')),
  draft_options jsonb not null default '{}' check (jsonb_typeof(draft_options) = 'object'),
  issued_number text unique,
  issued_at timestamptz,
  issued_document jsonb check (jsonb_typeof(issued_document) = 'object'
    and issued_document ?& array['client','company','lines','totals']),
  created_at timestamptz not null default now(),
  check ((status = 'draft' and num_nonnulls(issued_number, issued_at, issued_document) = 0)
    or (status <> 'draft' and num_nonnulls(issued_number, issued_at, issued_document) = 3))
);
create index business_quotes_client on public.business_quotes(client_id, created_at desc);

create table public.business_quote_lines (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.business_quotes(id),
  position integer not null check (position >= 0),
  source_rate_id uuid references public.business_rates(id),
  description text not null,
  billing_unit text not null,
  quantity numeric(12,3) not null check (quantity > 0),
  duration_multiplier numeric(10,3) not null default 1 check (duration_multiplier > 0),
  unit_amount_bani integer not null check (unit_amount_bani >= 0),
  discount_kind text check (discount_kind in ('fixed', 'percent')),
  discount_value integer,
  unique(quote_id, position),
  check ((discount_kind is null and discount_value is null) or
    (discount_kind is not null and discount_value is not null and discount_value >= 0 and
      (discount_kind = 'fixed' or discount_value <= 10000)))
);

create table business_private.quote_number_sequences (
  year integer primary key check (year >= 2026),
  last_number integer not null check (last_number > 0)
);

create table public.business_audit (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  occurred_at timestamptz not null default clock_timestamp()
);

create function business_private.touch_and_audit() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  insert into public.business_audit(actor_id, action, entity, entity_id)
    values (auth.uid(), lower(tg_op), tg_table_name, coalesce(to_jsonb(new)->>'id', 'singleton'));
  return new;
end;
$$;
create trigger business_clients_audit before insert or update on public.business_clients
  for each row execute function business_private.touch_and_audit();
create trigger business_services_audit before insert or update on public.business_services
  for each row execute function business_private.touch_and_audit();
create trigger business_company_audit before insert or update on public.business_company
  for each row execute function business_private.touch_and_audit();

create function business_private.guard_issued_quote() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if old.issued_at is not null then
    if tg_op = 'DELETE' then
      raise exception 'Issued quote is immutable' using errcode = '23514';
    end if;
    if (to_jsonb(old) - 'status') is distinct from (to_jsonb(new) - 'status') then
      raise exception 'Issued quote is immutable' using errcode = '23514';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
create trigger business_quotes_immutable before update or delete on public.business_quotes
  for each row execute function business_private.guard_issued_quote();

create function business_private.guard_issued_lines() returns trigger
language plpgsql set search_path = ''
as $$
declare
  parent_ids uuid[];
  parent record;
begin
  if tg_op = 'INSERT' then parent_ids := array[new.quote_id];
  elsif tg_op = 'DELETE' then parent_ids := array[old.quote_id];
  else parent_ids := array[old.quote_id, new.quote_id];
  end if;
  for parent in select issued_at from public.business_quotes where id = any(parent_ids) order by id for update loop
    if parent.issued_at is not null then
      raise exception 'Issued quote lines are immutable' using errcode = '23514';
    end if;
  end loop;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
create trigger business_quote_lines_immutable before insert or update or delete on public.business_quote_lines
  for each row execute function business_private.guard_issued_lines();

-- Grant only the operations used by this release. Issuance and historical writes
-- will use explicitly authorized transactional functions when the generator ships.
do $$
declare item text;
begin
  foreach item in array array['business_admins','business_inventory','business_services','business_rates',
    'business_clients','business_company','business_quotes','business_quote_lines','business_audit']
  loop
    execute format('alter table public.%I enable row level security', item);
    execute format('revoke all on table public.%I from public, anon, authenticated', item);
    if item <> 'business_admins' then
      execute format('grant select on table public.%I to authenticated', item);
      execute format('create policy business_read on public.%I for select to authenticated using ((select public.business_is_admin()))', item);
    end if;
  end loop;
end;
$$;

grant insert (kind,name,tax_id,registration_no,billing_address,contact_name,email,phone,notes,archived),
  update (kind,name,tax_id,registration_no,billing_address,contact_name,email,phone,notes,archived)
  on public.business_clients to authenticated;
grant insert (name,notes,archived), update (name,notes,archived) on public.business_services to authenticated;
grant insert (singleton,name,tax_id,registration_no,billing_address,bank,iban,email,phone,conditions,vat_registered,vat_basis_points),
  update (singleton,name,tax_id,registration_no,billing_address,bank,iban,email,phone,conditions,vat_registered,vat_basis_points)
  on public.business_company to authenticated;

do $$
declare item text;
begin
  foreach item in array array['business_clients','business_services','business_company']
  loop
    execute format('create policy business_insert on public.%I for insert to authenticated with check ((select public.business_is_admin()))', item);
    execute format('create policy business_update on public.%I for update to authenticated using ((select public.business_is_admin())) with check ((select public.business_is_admin()))', item);
  end loop;
end;
$$;

revoke all on function public.business_is_admin() from public, anon, authenticated;
grant execute on function public.business_is_admin() to authenticated;
revoke all on all functions in schema business_private from public, anon, authenticated;
revoke all on sequence public.business_audit_id_seq from public, anon, authenticated;
commit;
