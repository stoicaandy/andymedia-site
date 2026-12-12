begin;

alter table public.business_quotes
  add column revision integer not null default 1,
  add column revises_id uuid references public.business_quotes(id),
  add column reserved boolean not null default false,
  add column updated_at timestamptz not null default now();
alter table public.business_quote_lines alter column discount_value type bigint;

create table business_private.quote_documents (
  quote_id uuid primary key references public.business_quotes(id),
  snapshot jsonb not null,
  pdf bytea,
  checksum text,
  completed_at timestamptz,
  check (num_nonnulls(pdf, checksum, completed_at) in (0, 3))
);

create function business_private.guard_quote_document() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Reserved commercial document is immutable' using errcode = '23514';
  end if;
  if old.pdf is not null or old.snapshot is distinct from new.snapshot or old.quote_id <> new.quote_id then
    raise exception 'Commercial document is immutable' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger business_quote_document_immutable before update or delete on business_private.quote_documents
  for each row execute function business_private.guard_quote_document();

create table public.business_quote_presets (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(btrim(name)) between 1 and 100),
  configuration jsonb not null check (jsonb_typeof(configuration) = 'object'),
  created_at timestamptz not null default now()
);
alter table public.business_quote_presets enable row level security;
revoke all on table public.business_quote_presets from public, anon, authenticated;
grant select on table public.business_quote_presets to authenticated;
create policy business_read on public.business_quote_presets for select to authenticated using ((select public.business_is_admin()));

create function business_private.quote_amount(value jsonb, maximum numeric, minimum numeric default 0)
returns numeric language plpgsql immutable set search_path = ''
as $$
declare amount numeric;
begin
  if jsonb_typeof(value) is distinct from 'number' then raise exception 'Invalid amount' using errcode = '22023'; end if;
  amount := (value #>> '{}')::numeric;
  if amount <> trunc(amount) or amount < minimum or amount > maximum then
    raise exception 'Invalid amount' using errcode = '22023';
  end if;
  return amount;
end;
$$;

create function business_private.quote_portion(base numeric, adjustment jsonb) returns numeric
language plpgsql immutable set search_path = ''
as $$
declare amount numeric;
begin
  if coalesce(adjustment, 'null') = 'null' then return 0; end if;
  if adjustment->>'kind' = 'percent' then
    amount := round(base * business_private.quote_amount(adjustment->'value', 10000) / 10000);
  elsif adjustment->>'kind' = 'fixed' then
    amount := business_private.quote_amount(adjustment->'value', 9007199254740991);
  else raise exception 'Invalid adjustment' using errcode = '22023';
  end if;
  if amount > base then raise exception 'Adjustment exceeds its base' using errcode = '22023'; end if;
  return amount;
end;
$$;

create function public.business_quote_save(p_id uuid, p_revision integer, p_data jsonb) returns integer
language plpgsql security definer set search_path = ''
as $$
declare q public.business_quotes%rowtype;
  buyer uuid;
  starts date;
  ends date;
  valid date;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  if p_id is null or p_revision is null or jsonb_typeof(p_data) is distinct from 'object'
    or pg_column_size(p_data) > 400000 or jsonb_typeof(p_data->'lines') is distinct from 'array'
    or jsonb_array_length(p_data->'lines') > 200
    or coalesce(p_data->>'mode', '') not in ('detailed','global')
    or length(coalesce(p_data->>'event','')) > 200 or length(coalesce(p_data->>'location','')) > 300
    or length(coalesce(p_data->>'remarks','')) > 4000 or length(coalesce(p_data->>'conditions','')) > 4000 then
    raise exception 'Invalid draft' using errcode = '22023';
  end if;
  buyer := nullif(p_data->>'clientId','')::uuid;
  starts := nullif(p_data->>'start','')::date;
  ends := nullif(p_data->>'end','')::date;
  valid := nullif(p_data->>'validUntil','')::date;
  if (starts is not null and ends < starts) then raise exception 'Invalid event dates' using errcode = '22023'; end if;
  if p_revision = 0 then
    insert into public.business_quotes(id, revision) values (p_id, 0) on conflict (id) do nothing;
  end if;
  select * into q from public.business_quotes where id = p_id for update;
  if not found or q.status <> 'draft' or q.reserved then
    raise exception 'Draft is unavailable' using errcode = '40001';
  end if;
  if q.revision <> p_revision then
    if q.draft_options = p_data then return q.revision; end if;
    raise exception 'Draft changed in another session' using errcode = '40001';
  end if;
  update public.business_quotes set client_id = buyer, event_name = coalesce(p_data->>'event',''),
    event_location = coalesce(p_data->>'location',''), event_date = starts, valid_until = valid,
    draft_options = p_data, revision = revision + 1, updated_at = clock_timestamp()
    where id = p_id returning revision into q.revision;
  return q.revision;
end;
$$;

create function business_private.quote_snapshot(p_id uuid, p_number text, p_time timestamptz) returns jsonb
language plpgsql set search_path = ''
as $$
declare
  q public.business_quotes%rowtype;
  d jsonb;
  buyer public.business_clients%rowtype;
  issuer public.business_company%rowtype;
  line jsonb;
  all_lines jsonb := '[]';
  subtotal numeric := 0;
  gross_line numeric;
  off_line numeric;
  quantity numeric;
  duration numeric;
  conversion numeric;
  amount numeric;
  item_id uuid;
  rate_id uuid;
  kind text;
  category text;
  deduction numeric;
  net numeric;
  vat numeric;
  gross numeric;
  advance numeric;
  stock record;
begin
  select * into strict q from public.business_quotes where id = p_id;
  d := q.draft_options;
  select * into buyer from public.business_clients where id = q.client_id and not archived;
  select * into issuer from public.business_company where singleton;
  if buyer.id is null or issuer.vat_registered is null or nullif(btrim(issuer.tax_id),'') is null
    or nullif(btrim(issuer.registration_no),'') is null or nullif(btrim(issuer.billing_address),'') is null
    or length(btrim(q.event_name)) = 0
    or q.event_date is null or q.valid_until is null or nullif(btrim(q.event_location),'') is null
    or coalesce(jsonb_array_length(d->'lines'), 0) = 0 then
    raise exception 'Complete the client, issuer, event and quote lines' using errcode = '22023';
  end if;
  if coalesce(d->>'mode','') not in ('detailed','global') then raise exception 'Invalid quote mode' using errcode = '22023'; end if;
  for line in select * from jsonb_array_elements(d->'lines') loop
    kind := line->>'kind';
    item_id := nullif(line->>'itemId','')::uuid;
    rate_id := nullif(line->>'rateId','')::uuid;
    quantity := business_private.quote_amount(line->'quantity', 1000000000, 1);
    duration := business_private.quote_amount(line->'duration', 1000000, 1);
    if line ? 'elapsedMinutes' then
      perform business_private.quote_amount(line->'elapsedMinutes', 525600);
    end if;
    if line ? 'intervalMinutes' then
      if not exists (select 1 from public.business_rates r where r.id = rate_id and
          r.duration_minutes = business_private.quote_amount(line->'intervalMinutes', 525600, 1))
        or duration is distinct from round(business_private.quote_amount(line->'elapsedMinutes', 525600, 1) * 1000 /
          business_private.quote_amount(line->'intervalMinutes', 525600, 1)) then
        raise exception 'Invalid billing duration' using errcode = '22023';
      end if;
    end if;
    conversion := business_private.quote_amount(line->'conversion', 100000000, 1);
    amount := business_private.quote_amount(line->'amount', 1000000000);
    category := null;
    if coalesce(kind,'') not in ('inventory','service','transport','staff','custom')
      or length(btrim(coalesce(line->>'title',''))) not between 1 and 250
      or length(btrim(coalesce(line->>'unit',''))) not between 1 and 30
      or length(coalesce(line->>'notes','')) > 1500
      or jsonb_typeof(line->'override') is distinct from 'boolean' then
      raise exception 'Invalid quote line' using errcode = '22023';
    end if;
    if kind = 'inventory' then
      select i.category into category from public.business_inventory i where i.id = item_id and
        coalesce((to_jsonb(i)->>'asset_rentable')::boolean,true);
      if not found then raise exception 'Inventory item not found' using errcode = '22023'; end if;
      if exists (select 1 from public.business_inventory i where i.id = item_id and i.stock_unit = 'piece')
        and mod(quantity * conversion, 1000000) <> 0 then
        raise exception 'Fractional physical equipment' using errcode = '22023';
      end if;
    elsif kind = 'service' then
      if not exists (select 1 from public.business_services where id = item_id and not archived) then
        raise exception 'Service unavailable' using errcode = '22023';
      end if;
    elsif item_id is not null or rate_id is not null then
      raise exception 'Invalid custom line reference' using errcode = '22023';
    end if;
    if rate_id is not null and not exists (
      select 1 from public.business_rates r where r.id = rate_id and
      ((kind = 'inventory' and r.inventory_id = item_id) or (kind = 'service' and r.service_id = item_id))
    ) then raise exception 'Rate does not match the item' using errcode = '22023'; end if;
    gross_line := round(amount * quantity * duration / 1000000);
    off_line := business_private.quote_portion(gross_line, line->'discount');
    subtotal := subtotal + gross_line - off_line;
    all_lines := all_lines || jsonb_build_array(line || jsonb_build_object(
      'lineGross', gross_line, 'lineDiscount', off_line, 'total', gross_line - off_line, 'group', category));
  end loop;
  for stock in
    select i.archived, i.stock_quantity,
      sum((entry->>'quantity')::numeric * (entry->>'conversion')::numeric / 1000000) as requested,
      bool_and((entry->>'override')::boolean) as acknowledged
    from jsonb_array_elements(all_lines) as entry
    join public.business_inventory i on i.id = (entry->>'itemId')::uuid
    where entry->>'kind' = 'inventory'
    group by i.id
  loop
    if (stock.archived or stock.requested > stock.stock_quantity) and not stock.acknowledged then
      raise exception 'Stock exception confirmation required' using errcode = '22023';
    end if;
  end loop;
  if coalesce(d->'negotiated','null') <> 'null' then
    if coalesce(d->'discount','null') <> 'null' then raise exception 'Conflicting global adjustments' using errcode = '22023'; end if;
    deduction := subtotal - business_private.quote_amount(d->'negotiated', subtotal);
  else deduction := business_private.quote_portion(subtotal, d->'discount');
  end if;
  net := subtotal - deduction;
  vat := case when issuer.vat_registered then round(net * issuer.vat_basis_points / 10000) else 0 end;
  gross := net + vat;
  if greatest(subtotal, gross) > 9007199254740991 then raise exception 'Total exceeds supported range' using errcode = '22023'; end if;
  advance := business_private.quote_portion(gross, d->'advance');
  return jsonb_build_object('number',p_number,'issuedAt',p_time,'event',btrim(q.event_name),
    'location',q.event_location,'start',q.event_date,'end',d->>'end','validUntil',q.valid_until,
    'remarks',coalesce(d->>'remarks',''),'conditions',coalesce(nullif(d->>'conditions',''),issuer.conditions),
    'mode',d->>'mode','rentalTerms',case when exists (
      select 1 from jsonb_array_elements(all_lines) as item where item->>'kind' = 'inventory'
    ) then coalesce(nullif(left(d->>'rentalTerms',4000),''),nullif(to_jsonb(issuer)->>'rental_terms',''),'Tarifele standard de închiriere sunt valabile pentru o perioadă totală de maximum 24 de ore, incluzând utilizarea efectivă în cadrul evenimentului de maximum 10–12 ore și timpii aferenți montajului și demontajului. Pentru perioade mai lungi, proiecte de mai multe zile sau alte situații speciale, tarifele se stabilesc individual.') end,
    'client',to_jsonb(buyer) - array['id','notes','archived','updated_at'],
    'company',to_jsonb(issuer) - array['singleton','conditions','rental_terms','updated_at'],
    'lines',all_lines,'totals',jsonb_build_object('subtotal',subtotal,'discount',deduction,'net',net,
      'vat',vat,'gross',gross,'advance',advance,'due',gross-advance));
end;
$$;

create function public.business_quote_prepare(p_id uuid, p_revision integer) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare q public.business_quotes%rowtype;
  stamp timestamptz := clock_timestamp();
  calendar_year integer;
  serial integer;
  reference text;
  document jsonb;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  select * into strict q from public.business_quotes where id = p_id for update;
  if exists (select 1 from business_private.quote_documents where quote_id = p_id) then
    return (select jsonb_build_object('snapshot', snapshot, 'complete', pdf is not null)
      from business_private.quote_documents where quote_id = p_id);
  end if;
  if q.status <> 'draft' or q.revision is distinct from p_revision then
    raise exception 'Draft changed' using errcode = '40001';
  end if;
  document := business_private.quote_snapshot(p_id, 'PREVIEW', stamp);
  calendar_year := extract(year from stamp at time zone 'Europe/Bucharest');
  insert into business_private.quote_number_sequences(year,last_number) values (calendar_year,1)
  on conflict (year) do update set last_number = business_private.quote_number_sequences.last_number + 1
  returning last_number into serial;
  reference := lpad(serial::text, greatest(3,length(serial::text)), '0') || '/' || calendar_year;
  document := jsonb_set(document,'{number}',to_jsonb(reference));
  insert into business_private.quote_documents(quote_id,snapshot) values (p_id,document);
  update public.business_quotes set reserved=true where id=p_id;
  return jsonb_build_object('snapshot',document,'complete',false);
end;
$$;

create function public.business_quote_finish(p_id uuid, p_pdf_base64 text) returns text
language plpgsql security definer set search_path = ''
as $$
declare q public.business_quotes%rowtype;
  saved business_private.quote_documents%rowtype;
  bytes bytea;
  stamp timestamptz;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  select * into strict q from public.business_quotes where id = p_id for update;
  select * into strict saved from business_private.quote_documents where quote_id = p_id;
  if saved.pdf is not null then return saved.snapshot->>'number'; end if;
  if not q.reserved or q.status <> 'draft' or length(coalesce(p_pdf_base64,'')) not between 28 and 11000000 then
    raise exception 'Invalid document' using errcode = '22023';
  end if;
  bytes := decode(p_pdf_base64,'base64');
  if substring(bytes from 1 for 5) <> convert_to('%PDF-','UTF8')
    or position(convert_to('%%EOF','UTF8') in bytes) = 0 then raise exception 'Invalid PDF' using errcode = '22023'; end if;
  stamp := (saved.snapshot->>'issuedAt')::timestamptz;
  insert into public.business_quote_lines(quote_id,position,source_rate_id,description,billing_unit,quantity,duration_multiplier,unit_amount_bani,discount_kind,discount_value)
    select p_id, ord, nullif(entry->>'rateId','')::uuid, entry->>'title', entry->>'unit',
      (entry->>'quantity')::numeric / 1000, (entry->>'duration')::numeric / 1000, (entry->>'amount')::integer,
      entry->'discount'->>'kind', (entry->'discount'->>'value')::bigint
    from jsonb_array_elements(saved.snapshot->'lines') with ordinality as x(entry,ord);
  update public.business_quotes set status='issued', issued_number=saved.snapshot->>'number',
    issued_at=stamp, issued_document=saved.snapshot, reserved=false, updated_at=clock_timestamp() where id=p_id;
  update business_private.quote_documents set pdf=bytes, checksum=encode(sha256(bytes),'hex'),
    completed_at=clock_timestamp() where quote_id=p_id;
  insert into public.business_audit(actor_id,action,entity,entity_id) values (auth.uid(),'issue','quote',p_id::text);
  return saved.snapshot->>'number';
end;
$$;

create function public.business_quote_preview(p_id uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  return coalesce((select snapshot from business_private.quote_documents where quote_id=p_id),
    business_private.quote_snapshot(p_id,'PREVIEW',clock_timestamp()));
end;
$$;

create function public.business_quote_pdf(p_id uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  return (select jsonb_build_object('base64', encode(pdf,'base64'),'name',snapshot->>'number','sha256',checksum)
    from business_private.quote_documents where quote_id=p_id and pdf is not null);
end;
$$;

create function public.business_quote_copy(p_id uuid, p_new_id uuid, p_revision boolean, p_old_rates boolean) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare q public.business_quotes%rowtype;
  d jsonb;
  lines jsonb;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  select * into strict q from public.business_quotes where id=p_id;
  if p_revision and q.status='draft' then raise exception 'Issue the original before revising' using errcode='22023'; end if;
  d := q.draft_options;
  if q.status <> 'draft' then
    d := d || jsonb_build_object('lines',q.issued_document->'lines','conditions',q.issued_document->>'conditions','rentalTerms',coalesce(q.issued_document->>'rentalTerms',''));
  end if;
  if not p_old_rates and not p_revision then
    select coalesce(jsonb_agg(case when line->>'kind' in ('inventory','service') then
      (line - 'intervalMinutes') || jsonb_build_object('amount',r.amount_bani,'rateId',r.id,'unit',coalesce(r.billing_unit,line->>'unit'),
        'conversion',coalesce(round(r.units_per_billing*1000),(line->>'conversion')::numeric),
        'discount',null,'override',false) || case when r.duration_minutes is not null and (line->>'elapsedMinutes')::numeric > 0
          then jsonb_build_object('intervalMinutes',r.duration_minutes,'duration',
            round((line->>'elapsedMinutes')::numeric * 1000 / r.duration_minutes))
          else '{}'::jsonb end else line end order by ord), '[]'::jsonb) into lines
    from jsonb_array_elements(coalesce(d->'lines','[]')) with ordinality as x(line,ord)
    left join public.business_rates r on r.status='active' and
      ((line->>'kind'='inventory' and r.inventory_id=(line->>'itemId')::uuid)
        or (line->>'kind'='service' and r.service_id=(line->>'itemId')::uuid));
    d := d || jsonb_build_object('lines',lines,'discount',null,'negotiated',null,'advance',null);
  end if;
  if not p_revision then
    d := d || jsonb_build_object('clientId',null,'event','','location','','start','','end','','validUntil','');
  end if;
  insert into public.business_quotes(id,client_id,event_name,event_location,event_date,valid_until,draft_options,revises_id)
    values(p_new_id,case when p_revision then q.client_id end,coalesce(d->>'event',''),coalesce(d->>'location',''),
      nullif(d->>'start','')::date,nullif(d->>'validUntil','')::date,d,case when p_revision then p_id end)
    on conflict (id) do nothing;
  insert into public.business_audit(actor_id,action,entity,entity_id)
    values(auth.uid(),case when p_revision then 'revise' else 'duplicate' end,'quote',p_new_id::text);
  return p_new_id;
end;
$$;

create function public.business_quote_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  if p_status not in ('sent','accepted','rejected','expired') then raise exception 'Invalid status' using errcode='22023'; end if;
  update public.business_quotes set status=p_status where id=p_id and
    (status in ('issued','sent') or (status='expired' and p_status in ('accepted','rejected')));
  if not found then raise exception 'Invalid status change' using errcode='22023'; end if;
  insert into public.business_audit(actor_id,action,entity,entity_id) values(auth.uid(),p_status,'quote',p_id::text);
end;
$$;

create function public.business_quote_list(p_search text, p_status text, p_offset integer)
returns table(id uuid,event_name text,event_date date,status text,beneficiary text,issued_number text,
  valid_until date,created_at timestamptz,event_location text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  return query
    with rows as (
      select q.id,q.event_name,q.event_date,
        case when q.status in ('issued','sent') and q.valid_until < (now() at time zone 'Europe/Bucharest')::date
          then 'expired' else q.status end as status,
        coalesce(q.issued_document->'client'->>'name',c.name) as beneficiary,q.issued_number,
        q.valid_until,q.created_at,q.event_location
      from public.business_quotes q left join public.business_clients c on c.id=q.client_id
    )
    select r.* from rows r where (coalesce(p_status,'')='' or r.status=p_status)
      and strpos(lower(concat_ws(' ',r.event_name,r.event_location,r.beneficiary,r.issued_number,r.event_date::text)),
        lower(left(coalesce(p_search,''),150))) > 0
    order by r.created_at desc,r.id desc limit 31 offset greatest(0,coalesce(p_offset,0));
end;
$$;

create function public.business_quote_preset(p_name text, p_lines jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare result uuid;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  if jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines) not between 1 and 200
    or pg_column_size(p_lines) > 400000 then raise exception 'Invalid preset' using errcode='22023'; end if;
  insert into public.business_quote_presets(name,configuration)
    select btrim(p_name),jsonb_build_object('lines',jsonb_agg(
      (line - array['lineGross','lineDiscount','total','group']) ||
      jsonb_build_object('amount',case when line->>'kind' in ('inventory','service') then null else line->'amount' end,
        'rateId',null,'discount',null,'override',false) - 'intervalMinutes' order by ord))
    from jsonb_array_elements(p_lines) with ordinality as x(line,ord)
    returning id into result;
  return result;
end;
$$;

do $$
declare func regprocedure;
begin
  for func in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname like 'business_quote_%'
  loop
    execute format('revoke all on function %s from public, anon, authenticated',func);
    execute format('grant execute on function %s to authenticated',func);
  end loop;
end;
$$;
revoke all on all functions in schema business_private from public, anon, authenticated;
commit;
