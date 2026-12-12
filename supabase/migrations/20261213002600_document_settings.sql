begin;

create table business_private.document_settings (
  singleton boolean primary key default true check(singleton),
  prefix text not null default '' check(prefix ~ '^[A-Z0-9]{0,10}$'),
  days integer check(days between 1 and 365),
  revision integer not null default 0
);
insert into business_private.document_settings default values;
revoke all on business_private.document_settings from public, anon, authenticated;

create function public.business_settings(p_data jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  op text := coalesce(p_data->>'operation','read');
  yr integer := extract(year from now() at time zone 'Europe/Bucharest');
  target uuid;
begin
  if not public.business_is_admin() then raise insufficient_privilege; end if;
  if op in ('comercial','numerotare') then
    update business_private.document_settings set
      days=case when op='comercial' then nullif(p_data->>'days','')::integer else days end,
      prefix=case when op='numerotare' then upper(trim(p_data->>'prefix')) else prefix end,
      revision=revision+1
    where singleton and revision=(p_data->>'revision')::integer;
    if not found then raise serialization_failure; end if;
  elsif op='administrators' then
    return jsonb_build_object('admins',(select jsonb_agg(jsonb_build_object(
      'id',a.user_id,'email',u.email,'active',a.active,'self',a.user_id=auth.uid()) order by u.email)
      from public.business_admins a join auth.users u on u.id=a.user_id));
  elsif op='toggle' then
    perform pg_advisory_xact_lock(26130026);
    target := (p_data->>'id')::uuid;
    if not public.business_is_admin() or target=auth.uid() then raise insufficient_privilege; end if;
    update public.business_admins set active=(p_data->>'active')::boolean
      where user_id=target and active<>(p_data->>'active')::boolean;
    if not found then raise serialization_failure; end if;
  elsif op<>'read' then raise insufficient_privilege;
  end if;
  return (select jsonb_build_object('prefix',prefix,'days',days,'revision',revision,'year',yr,
    'next',1+coalesce((select last_number from business_private.quote_number_sequences where year=yr),0))
    from business_private.document_settings where singleton);
end;
$$;
revoke all on function public.business_settings(jsonb) from public,anon;
grant execute on function public.business_settings(jsonb) to authenticated;

-- Preserve the existing reservation transaction and all previously frozen snapshots.
create or replace function public.business_quote_prepare(p_id uuid, p_revision integer) returns jsonb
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
  reference := (select case when prefix='' then '' else prefix||'-' end from business_private.document_settings where singleton) || lpad(serial::text, greatest(3,length(serial::text)), '0') || '/' || calendar_year;
  document := jsonb_set(document,'{number}',to_jsonb(reference));
  insert into business_private.quote_documents(quote_id,snapshot) values (p_id,document);
  update public.business_quotes set reserved=true where id=p_id;
  return jsonb_build_object('snapshot',document,'complete',false);
end;
$$;
commit;
